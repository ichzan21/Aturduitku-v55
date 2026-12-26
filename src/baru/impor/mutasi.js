// Dari berkas mutasi ke catatan. Pembaca PDF dan CSV-nya (pdfStatement.js, bankImport.js) sama dengan yang dipakai aplikasi sebelumnya.
import { detectFinancialProvider, findWalletForProvider, parseStatementCSV, walletDraftForProvider } from '../../bankImport.js'
import { extractPdfStatement, parsePdfStatementLines, validatePdfStatement } from '../../pdfStatement.js'
import { inferExpenseCategory } from '../../transactionCategory.js'
import { inferIncomeCategory } from '../../incomeCategory.js'
import { storeMoney } from '../../moneyValue.js'
import { susunLaporan } from './laporan.js'
import { NAMA_KAT, pengaruh } from '../buku.js'
import { baca, dari, iso, pas, uangKini } from '../uang.js'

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
  const kini = iso()
  // `ref` sama persis dengan tanda impor aplikasi sebelumnya, supaya berkas yang dulu sudah diimpor tetap dikenali.
  const baris = mentah.map((r, i) => {
    const jml = pas(Number(r.jml)), masuk = r.tipe === 'pemasukan', nama = masuk ? null : inferExpenseCategory(r.ket).name
    return { tgl: r.tgl, ket: r.ket.slice(0, 80), jml, tipe: masuk ? 'in' : 'out', namaKat: nama === 'Lainnya' ? NAMA_KAT[baca(r.ket + ' 1000').kat] || nama : nama, ragu: !!r.needsReview, ref: `${r.bank || penyedia}|${r.sourceIndex ?? i}|${r.tgl}|${r.tipe}|${r.jml}|${String(r.ket || '').trim().toLowerCase()}` }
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
  const milik = s.tx.filter(t => t.dompet === id || t.ke === id), ref = new Set(milik.map(t => t.ref).filter(Boolean)), berkas = new Set(baris.map(b => b.ref)), sisa = {}
  for (const t of milik) if (!berkas.has(t.ref)) { const k = `${t.tgl}|${pengaruh(t, id)}`; sisa[k] = (sisa[k] || 0) + 1 }
  return baris.map(b => { if (ref.has(b.ref)) return 'ada'; const k = `${b.tgl}|${b.tipe === 'in' ? b.jml : -b.jml}`; if (sisa[k] > 0) { sisa[k]--; return 'mirip' } return 'baru' })
}
// Perintah untuk pembukuan.js. Saldo akhir dari bank dijadikan patokan di tanggal mutasi: catatan yang lebih baru tetap dihitung di atasnya.
export const susunImpor = (s, { dompet, baru, penyedia, baris, awal, akhir, sampai }) => ({
  type: 'impor', dompet: baru ? null : dompet,
  baris: [...baris].sort((x, y) => x.tgl.localeCompare(y.tgl)).map(b => ({ tgl: b.tgl, ket: b.ket, jml: storeMoney(b.jml), importRef: b.ref, ...(b.tipe === 'in' ? { tipe: 'pemasukan', katId: inferIncomeCategory(b.ket) || 'Lainnya', customKat: '', incomeCategoryAuto: true } : { tipe: 'pengeluaran', katId: b.kat ?? '', customKat: b.kat == null ? 'Di luar budget' : '', budgetExcluded: b.kat == null }) })),
  opsi: { currency: s.set.uang, provider: penyedia, createWallet: baru ? { nama: baru.nama, tipe: baru.tipe, norek: baru.no || '', saldo: storeMoney(awal ?? 0) } : null, patokan: akhir == null ? null : { nilai: akhir, tgl: sampai } },
})
