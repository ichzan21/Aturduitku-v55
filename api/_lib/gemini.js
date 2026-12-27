// Memanggil Gemini dari server. Kunci hanya dikirim lewat header, tidak pernah ke browser atau ke alamat.
// Bentuk permintaan: https://aistudio.google.com/docs/text-generation
export const GEMINI_DEFAULT_MODEL = "gemini-helium";
const ALAMAT = "https://generativelanguage.googleapis.com/v1beta/models/";
const galat = (status, message) => Object.assign(new Error(message), { status });

// Gemini meminta giliran user dan model bergantian, dimulai dari user.
const giliran = messages => {
  const contents = [];
  for (const { role, content } of messages) {
    const r = role === "assistant" ? "model" : "user";
    const akhir = contents.at(-1);
    if (!akhir && r === "model") continue;
    if (akhir?.role === r) akhir.parts[0].text += `\n\n${content}`;
    else contents.push({ role: r, parts: [{ text: content }] });
  }
  return contents;
};

export async function askGemini({ apiKey, model = GEMINI_DEFAULT_MODEL, systemPrompt, messages, timeoutMs = 22_000, fetchImpl = fetch }) {
  if (!/^[\w.-]+$/.test(model)) throw galat(503, "Gemini model name invalid");
  let res, data;
  try {
    res = await fetchImpl(`${ALAMAT}${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: giliran(messages),
        // Batas ini termasuk token berpikir, jadi lebih longgar daripada panjang jawabannya.
        generationConfig: { maxOutputTokens: 4096 },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    data = await res.json().catch(() => ({}));
  } catch (error) {
    throw galat(["TimeoutError", "AbortError"].includes(error?.name) ? 504 : 502, "Gemini unreachable");
  }
  if (!res.ok) throw galat(res.status, `Gemini response ${res.status}`);
  const reply = (data.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || "").join("").trim();
  if (!reply) throw galat(502, "Gemini returned no text");
  return reply;
}
