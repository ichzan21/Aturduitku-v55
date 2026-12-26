// Penulis PDF kecil: A4, satuan mm dari kiri atas, huruf Helvetica bawaan pembaca PDF.
const K = 72 / 25.4, W = 210, H = 297
const urai = t => t.split(' ').map(Number)
// Lebar huruf Helvetica untuk kode 32 sampai 126, dalam seperseribu ukuran huruf.
const BIASA = urai('278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584')
const TEBAL = urai('278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584')
const GANTI = { '−': '-', '–': '-', '—': '-', '‘': "'", '’': "'", '“': '"', '”': '"', '…': '...', '•': '-', '\u0e3f': 'THB ' }
// Huruf yang tidak ada di Helvetica disederhanakan (ş jadi s), dan emoji dibuang.
export const bersih = v => [...String(v ?? '')].map(c => {
  if (GANTI[c]) return GANTI[c]
  if (/\s/.test(c)) return ' '
  const n = c.codePointAt(0)
  if (n >= 32 && n < 127 || n > 160 && n < 256) return c
  const d = c.normalize('NFKD').replace(/[^\x20-\x7e]/g, '')
  return d || (/[\p{L}\p{N}]/u.test(c) ? '?' : '')
}).join('').replace(/ {2,}/g, ' ').trim()
export const lebar = (t, ukuran, tebal) => { let n = 0; for (const c of t) { const i = (c.charCodeAt(0) < 127 ? c : c.normalize('NFD')[0]).charCodeAt(0) - 32; n += (tebal ? TEBAL : BIASA)[i] || 556 } return n * ukuran / 1000 / K }
const a = n => +n.toFixed(3)

export function Pdf(judul, bahasa) {
  const hal = []; let isi, ukuran = 9, tebal = false, warna = '0 0 0'
  const rgb = c => c.map(v => a(v / 255)).join(' '), teksPdf = t => bersih(t).replace(/[\\()]/g, '\\$&')
  const p = {
    W, H,
    halaman() { isi = []; hal.push(isi); return p },
    jumlah: () => hal.length,
    ke(i) { isi = hal[i]; return p },
    isi(c) { isi.push(rgb(c) + ' rg'); return p },
    garis(c, w) { isi.push(`${rgb(c)} RG ${a(w * K)} w`); return p },
    huruf(t, u, c) { tebal = t; ukuran = u; if (c) warna = rgb(c); return p },
    kotak(x, y, w, h, m = 'f') { isi.push(`${a(x * K)} ${a((H - y - h) * K)} ${a(w * K)} ${a(h * K)} re ${m}`); return p },
    lengkung(x, y, w, h, r, m = 'f') {
      r = Math.min(r, w / 2, h / 2); const q = r * .4477, X = v => a(v * K), Y = v => a((H - v) * K), t = (...v) => v.map((n, i) => i % 2 ? Y(n) : X(n)).join(' ')
      isi.push(`${t(x + r, y)} m ${t(x + w - r, y)} l ${t(x + w - q, y, x + w, y + q, x + w, y + r)} c ${t(x + w, y + h - r)} l ${t(x + w, y + h - q, x + w - q, y + h, x + w - r, y + h)} c ${t(x + r, y + h)} l ${t(x + q, y + h, x, y + h - q, x, y + h - r)} c ${t(x, y + r)} l ${t(x, y + q, x + q, y, x + r, y)} c h ${m}`); return p
    },
    lurus(x1, y1, x2, y2) { isi.push(`${a(x1 * K)} ${a((H - y1) * K)} m ${a(x2 * K)} ${a((H - y2) * K)} l S`); return p },
    // rata: 0 kiri, .5 tengah, 1 kanan. `muat` mengecilkan huruf lalu memotong teks yang tetap terlalu panjang.
    tulis(t, x, y, rata = 0, muat) {
      t = bersih(t); let u = ukuran
      if (muat) { const l = lebar(t, u, tebal); if (l > muat) u = Math.max(u * .72, u * muat / l); while (t.length > 1 && lebar(t, u, tebal) > muat + .01) t = t.replace(/(?:\.\.\.)?$/, '').slice(0, -1).trimEnd() + '...' .slice(0, t.length > 4 ? 3 : 0) }
      isi.push(`BT ${warna} rg /F${tebal ? 2 : 1} ${a(u)} Tf ${a((x - lebar(t, u, tebal) * rata) * K)} ${a((H - y) * K)} Td (${teksPdf(t)}) Tj ET`); return p
    },
    // Berkas jadi, sebagai byte. Semua karakter sudah Latin-1, jadi satu karakter satu byte.
    berkas() {
      const n = hal.length, ob = [`<</Type/Catalog/Pages 2 0 R/Lang(${bahasa})/ViewerPreferences<</DisplayDocTitle true>>>>`, `<</Type/Pages/Count ${n}/Kids[${hal.map((_, i) => `${6 + i * 2} 0 R`).join(' ')}]>>`, ...['Helvetica', 'Helvetica-Bold'].map(f => `<</Type/Font/Subtype/Type1/BaseFont/${f}/Encoding/WinAnsiEncoding>>`), `<</Title(${teksPdf(judul)})/Creator(AturDuitku)>>`]
      hal.forEach((h, i) => { const s = h.join('\n'); ob.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>>>/Contents ${7 + i * 2} 0 R>>`, `<</Length ${s.length}>>\nstream\n${s}\nendstream`) })
      let o = '%PDF-1.4\n'; const letak = ob.map((b, i) => { const l = o.length; o += `${i + 1} 0 obj\n${b}\nendobj\n`; return l }), x = o.length
      o += `xref\n0 ${ob.length + 1}\n0000000000 65535 f \n${letak.map(l => String(l).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<</Size ${ob.length + 1}/Root 1 0 R/Info 5 0 R>>\nstartxref\n${x}\n%%EOF`
      return Uint8Array.from(o, c => c.charCodeAt(0))
    },
  }
  return p
}
