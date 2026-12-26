// Dari berkas mutasi ke catatan. Pembaca PDF dan CSV-nya (pdfStatement.js, bankImport.js) disalin dari aplikasi asli.
import { detectFinancialProvider, findWalletForProvider, parseStatementCSV, walletDraftForProvider } from './bankImport.js'
import { extractPdfStatement, parsePdfStatementLines, validatePdfStatement } from './pdfStatement.js'
import { inferExpenseCategory } from './transactionCategory.js'
import { susunLaporan } from './laporan.js'
import { pengaruh, reducer } from '../buku.js'
import { baca, bulat, dari, iso, pas, uangKini } from '../uang.js'

const KAT = { 'Makan & Minum': 1, Transportasi: 2, 'Tagihan & Utilitas': 3, Kesehatan: 4, Belanja: 5, Hiburan: 6, Pendidikan: 7, Investasi: 8 }
const TANDA = { IDR: /\bIDR\b|\bRp\.?(?=\s*[\d+-])/i, MYR: /\bMYR\b|\bRinggit\b|\bRM(?=\s*\d)/i, SGD: /\bSGD\b|S\$/i, THB: /\bTHB\b|\bBaht\b|\u0e3f/i, TND: /\bTND\b|\bDT(?=\s*\d)/i }
export const uangBerkas = teks => { const a = Object.keys(TANDA).filter(k => TANDA[k].test(teks)); return a.length === 1 ? a[0] : null }
const gagal = kode => Object.assign(new Error(kode), { code: kode })

// Bahan laporan dari berkas terakhir. Hanya di memori, tidak pernah disimpan atau dikirim.
let jejak = null
export const laporanTerakhir = () => jejak && susunLaporan(jejak)
export const bacaTeks = (isi, pdf) => {
  jejak = { isi, pdf, uang: uangKini().kode }
  try { return olahTeks(isi, pdf) } catch (e) { jejak.kode = e.code || 'RUSAK'; throw e }
}
const olahTeks = (isi, pdf) => {
  const teks = pdf ? isi.join('\n') : isi, kode = uangKini().kode, asing = uangBerkas(teks)
  jejak.asing = asing
  if (asing && asing !== kode) throw Object.assign(gagal('UANG_BEDA'), { asing })
  const penyedia = detectFinancialProvider(teks), mentah = pdf ? parsePdfStatementLines(isi, penyedia, kode) : parseStatementCSV(teks, penyedia, kode)
  const cek = pdf ? validatePdfStatement(isi, mentah, kode) : null
  Object.assign(jejak, { penyedia, mentah, cek })
  if (cek?.hasReference && !cek.accurate) throw gagal('TOTAL_BEDA')
  const kini = iso(), n = {}
  const baris = mentah.map(r => {
    const jml = pas(Number(r.jml)), tipe = r.tipe === 'pemasukan' ? 'in' : 'out', dasar = [r.bank, r.tgl, tipe, jml, r.ket.toLowerCase()].join('|'); n[dasar] = (n[dasar] || 0) + 1
    return { tgl: r.tgl, ket: r.ket.slice(0, 80), jml, tipe, kat: tipe === 'out' ? KAT[inferExpenseCategory(r.ket)?.name || inferExpenseCategory(r.ket)] || baca(r.ket + ' 1000').kat || 9 : null, ragu: r.needsReview, ref: `${dasar}|${n[dasar]}` }
  }).filter(r => iso(dari(r.tgl)) === r.tgl && r.tgl <= kini && r.jml > 0)
  if (!baris.length) throw gagal('KOSONG')
  return { penyedia: penyedia === 'Generic' ? null : penyedia, baris, awal: cek?.expected?.opening ?? null, akhir: cek?.expected?.closing ?? null }
}
export const bacaBerkas = async (f, sandi = '') => {
  jejak = null
  if (f.size > 20 * 1024 * 1024) throw gagal('BESAR')
  if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') return bacaTeks(await extractPdfStatement(f, sandi), true)
  if (/\.(csv|txt)$/i.test(f.name) || /csv|text/.test(f.type)) return bacaTeks(await f.text(), false)
  throw gagal('JENIS')
}
export const dompetUntuk = (s, penyedia) => penyedia ? findWalletForProvider(s.dompet, penyedia)?.id ?? null : null
export const dompetBaru = penyedia => { const d = penyedia && walletDraftForProvider(penyedia); return d ? { nama: d.nama, tipe: d.tipe, no: '' } : null }

// 'ada': baris yang sama pernah diimpor. 'mirip': tanggal, arah, dan nominalnya sudah tercatat di dompet itu.
export const tandai = (s, id, baris) => {
  const milik = s.tx.filter(t => t.dompet === id || t.ke === id), ref = new Set(milik.map(t => t.ref).filter(Boolean)), sisa = {}
  for (const t of milik) if (!t.ref) { const p = pengaruh(t, id), k = `${t.tgl}|${p}`; sisa[k] = (sisa[k] || 0) + 1 }
  return baris.map(b => { if (ref.has(b.ref)) return 'ada'; const k = `${b.tgl}|${b.tipe === 'in' ? b.jml : -b.jml}`; if (sisa[k] > 0) { sisa[k]--; return 'mirip' } return 'baru' })
}
// Saldo akhir dari bank dijadikan patokan: catatan yang lebih baru dari mutasi tetap dihitung di atasnya.
export const terapkan = (s, { dompet, baru, baris, awal, akhir, sampai, ket }) => {
  let id = dompet
  if (baru) { id = s.next; s = reducer(s, { type: 'simpan', di: 'dompet', item: { ...baru, saldo: awal ?? 0 } }) }
  for (const { ragu, ...b } of [...baris].sort((x, y) => x.tgl.localeCompare(y.tgl))) s = reducer(s, { type: 'tx', tx: { ...b, dompet: id, kat: b.tipe === 'out' ? (s.kat.some(k => k.id === b.kat) ? b.kat : 9) : null } })
  let koreksi = 0
  if (akhir != null) {
    const sesudah = s.tx.filter(t => t.tgl > sampai).reduce((n, t) => n + pengaruh(t, id), 0)
    koreksi = bulat(akhir + sesudah - s.dompet.find(d => d.id === id).saldo)
    if (koreksi) s = reducer(s, { type: 'tx', tx: { tipe: 'koreksi', jml: koreksi, dompet: id, ket, tgl: sampai } })
  }
  return { state: { ...s, aktif: id }, koreksi, id }
}
