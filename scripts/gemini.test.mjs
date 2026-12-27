import assert from 'node:assert/strict'
import test from 'node:test'
import { askGemini, GEMINI_DEFAULT_MODEL } from '../api/_lib/gemini.js'

const balas = (body, status = 200) => async (url, o) => { balas.url = url; balas.o = o; return { ok: status < 400, status, json: async () => body } }
const jawab = (...parts) => ({ candidates: [{ content: { role: 'model', parts }, finishReason: 'STOP' }] })
const dasar = { apiKey: 'kunci-uji', systemPrompt: 'Kamu Oyen.', messages: [{ role: 'assistant', content: 'Halo' }, { role: 'user', content: 'satu' }, { role: 'user', content: 'dua' }, { role: 'assistant', content: 'ya' }, { role: 'user', content: 'tiga' }] }

test('pesan dikirim bergantian user dan model, kunci hanya di header', async () => {
  const t = await askGemini({ ...dasar, fetchImpl: balas(jawab({ text: 'Aman.' })) }), b = JSON.parse(balas.o.body)
  assert.equal(t, 'Aman.')
  assert.equal(balas.url, `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_DEFAULT_MODEL}:generateContent`)
  assert.equal(balas.o.headers['x-goog-api-key'], 'kunci-uji'); assert.ok(!balas.o.body.includes('kunci-uji'))
  assert.deepEqual(b.contents, [{ role: 'user', parts: [{ text: 'satu\n\ndua' }] }, { role: 'model', parts: [{ text: 'ya' }] }, { role: 'user', parts: [{ text: 'tiga' }] }])
  assert.equal(b.system_instruction.parts[0].text, 'Kamu Oyen.'); assert.ok(!('temperature' in b.generationConfig))
})
test('bagian pikiran model tidak ikut ditampilkan', async () => {
  assert.equal(await askGemini({ ...dasar, fetchImpl: balas(jawab({ text: 'rahasia', thought: true }, { text: 'Ja' }, { text: 'di' })) }), 'Jadi')
})
test('gagal, kosong, dan terlalu lama menjadi galat berstatus', async () => {
  await assert.rejects(askGemini({ ...dasar, fetchImpl: balas({ error: { message: 'x' } }, 429) }), e => e.status === 429)
  await assert.rejects(askGemini({ ...dasar, fetchImpl: balas({ promptFeedback: { blockReason: 'SAFETY' } }) }), e => e.status === 502)
  await assert.rejects(askGemini({ ...dasar, timeoutMs: 20, fetchImpl: (u, o) => new Promise((_, no) => o.signal.addEventListener('abort', () => no(o.signal.reason))) }), e => e.status === 504)
})
test('nama model dari pengaturan tidak bisa mengubah alamat', async () => {
  await assert.rejects(askGemini({ ...dasar, model: '../x?key=1', fetchImpl: balas(jawab({ text: 'a' })) }), e => e.status === 503)
})
