import { T } from '../bahasa.js'
import { arahTx, kategoriTx, rinci } from '../ui.jsx'
import { uangKini } from '../uang.js'
// Di dalam bingkai pratinjau unduhan biasa diblokir. Kalau bingkainya punya cara simpan sendiri, itu yang dipakai.
const bingkai = window.self !== window.top, penyimpan = bingkai && window.claude?.use ? window.claude.use('downloads').catch(() => null) : null
const simpanLewatBingkai = async (nama, data, cadangan) => {
  const d = penyimpan && await Promise.race([penyimpan, new Promise(r => setTimeout(r, 1500, null))])
  if (!d) return cadangan()
  try { await d.save({ filename: nama, data }) } catch (e) { if (e?.code !== 'declined') cadangan() }
}
const pasang = (nama, blob) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4) }
export const unduh = (buka, nama, isi, jenis) => bingkai ? simpanLewatBingkai(nama, isi, () => buka('salin', { judul: nama, teks: isi })) : pasang(nama, new Blob(['\ufeff' + isi], { type: jenis }))
export const unduhPdf = (info, { nama, byte }) => bingkai ? simpanLewatBingkai(nama, byte, () => info(T`PDF tidak bisa diunduh dari pratinjau ini. Buka berkas AturDuitku.html langsung.`)) : pasang(nama, new Blob([byte], { type: 'application/pdf' }))
const JENIS = { in: 'Masuk', out: 'Keluar', tf: 'Transfer', nabung: 'Nabung goal', inves: 'Investasi', pakai: 'Pakai dana goal', isi: 'Isi amplop', balik: 'Kembali dari amplop', koreksi: 'Koreksi', pinjam: 'Dipinjamkan', kembali: 'Piutang kembali', kembaligoal: 'Piutang masuk goal', tik: 'Transfer sendiri keluar', tim: 'Transfer sendiri masuk', lain: 'Lainnya' }
export const tabel = (s, a) => [[T`Tanggal`, T`Catatan`, T`Jenis`, T`Kategori`, T`Rincian`, T`Biaya`, T`Nominal (${uangKini().kode})`], ...a.map(t => [t.tgl, t.ket, T(JENIS[t.tipe] || 'Lainnya'), ['out', 'inves', 'nabung'].includes(t.tipe) ? kategoriTx(s, t).nama : T(t.namaKat || ''), rinci(s, t).sub, t.biaya || 0, arahTx(t) === 'out' ? -Math.abs(t.jml) : t.jml])]
// Teks yang diawali = + - @ diberi petik supaya tidak dijalankan sebagai rumus di spreadsheet.
const aman = v => typeof v === 'string' && /^[=+\-@\t]/.test(v) ? "'" + v : v
export const csv = (s, a) => tabel(s, a).map(b => b.map(v => `"${String(aman(v)).replace(/"/g, '""')}"`).join(',')).join('\r\n')
export const tsv = (s, a) => tabel(s, a).map(b => b.map(v => String(aman(v)).replace(/[\t\n]/g, ' ')).join('\t')).join('\n')
