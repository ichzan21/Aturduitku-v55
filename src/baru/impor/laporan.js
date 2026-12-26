// Laporan untuk memperbaiki pembaca mutasi. Bentuk barisnya dipertahankan, isinya disamarkan:
// hanya istilah bank dan tanggal yang utuh, kata lain jadi "Xxxx" dan angka jadi 9.
import { iso } from '../uang.js'

const ISTILAH = new Set(`tanggal tgl date waktu time jam wib wita wit posting transaksi transaction transactions trx keterangan uraian description deskripsi remarks remark detail details rincian catatan
mutasi saldo balance awal akhir opening closing beginning ending previous sebelumnya debit debet kredit credit db cr dr k d nominal jumlah amount total subtotal ringkasan summary dana uang masuk keluar incoming outgoing money in out
periode period bulan month tahun year dari sampai to from s d halaman page hal of nomor no rekening account statement laporan finansial financial koran e estatement cabang branch kode code teller ref reference referensi
transfer trsf bi fast bifast rtgs skn kliring e-banking ebanking banking mobile online internet otomatis kr qris qr va virtual pembayaran payment bayar pembelian purchase tarik tunai setor setoran withdrawal deposit atm edc switching biaya admin adm fee charge bunga interest pajak tax top up topup isi ulang refund pengembalian cashback
mata currency idr rp rupiah myr rm sgd thb baht tnd dt bank central asia bca mandiri livin bni wondr bri brimo bsi syariah cimb niaga octo jenius btpn smbc permata btn danamon maybank ocbc uob dbs jago blu seabank gopay ovo shopeepay shopee linkaja flip negara indonesia rakyat tabungan tahapan giro
januari februari maret april mei juni juli agustus september oktober november desember january february march may june july august october december jan feb mar apr jun jul agu ags agt aug sep sept okt oct nov des dec senin selasa rabu kamis jumat sabtu minggu`.split(/\s+/))
const TANGGAL = /^(?:\d{1,2}[/-]\d{1,2}(?:[/-](?:\d{2}|20\d{2}))?|\d{1,2}\.\d{1,2}\.(?:\d{2}|20\d{2})|20\d{2}[/.-]\d{1,2}[/.-]\d{1,2})$/
export const samarkan = baris => String(baris).replace(/\d[\d.,:/-]*\d|\d|\p{L}+/gu, (t, i, semua) => {
  if (/\p{L}/u.test(t)) return ISTILAH.has(t.toLowerCase()) ? t : t.replace(/\p{Lu}/gu, 'X').replace(/[^X]/gu, 'x')
  // Angka yang menempel pada huruf atau angka lain bukan tanggal, misalnya bagian dari nomor rekening.
  const sendiri = !/[\p{L}\d.,-]/u.test(semua[i - 1] || ' ') && !/[\p{L}\d.,-]/u.test(semua[i + t.length] || ' ')
  if (sendiri && (/^0+(?:[.,]0+)?$/.test(t) || /\D/.test(t) && TANGGAL.test(t) || /^20[2-3]\d$/.test(t))) return t
  if (sendiri && /^\d{1,2}$/.test(t) && /^\s+(?:jan|feb|mar|apr|me[iy]|may|jun|jul|ag|aug|sep|o[kc]t|nov|de[sc])/i.test(semua.slice(i + t.length))) return t
  return t.replace(/\d/g, '9')
})
export const susunLaporan = ({ isi, pdf, penyedia, kode, asing, cek, mentah, uang }) => [
  `Laporan pembaca mutasi, ${iso()}`,
  `Jenis: ${pdf ? 'PDF' : 'CSV'}. Bank: ${penyedia || 'tidak dikenali'}. Mata uang: ${uang}${asing ? `, berkas ${asing}` : ''}. Hasil: ${kode || 'terbaca'}`,
  cek ? `Ringkasan bank: ${cek.hasReference ? `ada, saldo ${cek.referenceBalanced ? 'cocok' : 'tidak cocok'}, masuk ${cek.actual.income === cek.expected.income ? 'cocok' : 'beda'}, keluar ${cek.actual.expense === cek.expected.expense ? 'cocok' : 'beda'}` : 'tidak ditemukan'}` : '',
  '', `Baris terbaca: ${mentah?.length || 0}`, ...(mentah || []).slice(0, 80).map(r => `${r.tgl} ${r.tipe === 'pemasukan' ? 'masuk' : 'keluar'} ${samarkan(r.jml)}${r.needsReview ? ' (ragu)' : ''} | ${samarkan(r.ket)}`),
  '', 'Isi berkas:', ...(pdf ? isi : isi.split(/\r?\n/)).slice(0, 300).map(samarkan),
].join('\n')
