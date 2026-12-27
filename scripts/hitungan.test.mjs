import assert from 'node:assert/strict'
import test from 'node:test'
import { keBaru } from '../src/baru/jembatan.js'
import { anggaran, jumlah, katSemua, luarBudget, perKat, porsi, rekap, ringkas, sisaWaktu, teratas, timbang } from '../src/baru/buku.js'
import { bacaPeriode, halamanDari, pertanyaan } from '../src/baru/temuan.js'
import { akun, KINI } from './data-uji.mjs'

const s = keBaru(akun(), {}, KINI), des = rekap(s.tx, '2026-12-01', '2026-12-31')

test('sisa budget sama di Home dan di halaman Budget', () => {
  const r = ringkas(s, KINI), x = anggaran(perKat(s, des.tx))
  assert.deepEqual([x.alokasi, x.terpakai, x.sisa], [r.alokasi, r.terpakai, r.sisa]); assert.equal(x.terpakai, 965000)
  assert.equal(Math.round(x.persen), Math.round(965000 / 3550000 * 100)); assert.equal(r.persenBudget, x.persen)
})
test('rincian belanja per kategori ditambah di luar budget sama dengan total keluar', () => {
  assert.equal(jumlah(perKat(s, des.tx), k => k.belanja) + jumlah(luarBudget(des.tx).filter(t => t.tipe === 'out')), des.keluar)
})
test('tabungan dan investasi tidak disebut sebagai belanja terbesar', () => {
  const a = teratas(ringkas(s, KINI)); assert.equal(a[0].nama, 'Makan & Minum'); assert.ok(!a.some(k => k.nama === 'Investasi'))
})
test('bacaan laporan tidak menyebut investasi sebagai kenaikan pengeluaran', () => {
  const y = rekap(s.tx, '2026-11-01', '2026-11-30'), a = bacaPeriode(des, y, perKat(s, des.tx), perKat(s, y.tx), String)
  assert.match(a.find(x => x.id === 'naik').judul, /Makan & Minum/)
})
test('kategori yang sudah dihapus tetap muncul di laporan bulan lamanya', () => {
  const o = akun(); o.budgets = o.budgets.filter(b => b.id !== 5); o.budgetPeriods = { '2026-11': akun().budgets }
  const v = keBaru(o, {}, KINI), nov = v.tx.filter(t => t.tgl < '2026-12-01')
  assert.ok(!v.kat.some(k => k.id === 5)); const k = katSemua(v, nov).find(k => k.id === 5)
  assert.equal(k?.nama, 'Belanja'); assert.equal(k.alokasi, 0)
})
test('sisa waktu tagihan ditulis dengan kata yang benar', () => {
  assert.deepEqual(['', '2026-12-25', KINI, '2026-12-30'].map(t => sisaWaktu(t, KINI)), ['Tanpa jatuh tempo', 'Terlambat 2 hari', 'Jatuh tempo hari ini', '3 hari lagi'])
})
test('porsi tidak membagi dengan nol', () => { assert.deepEqual([porsi(5, 0), porsi(0, 0), porsi(1, 4), porsi(-1, 4)], [100, 0, 25, 0]) })
test('PDF bulanan: rincian pengeluaran dan tabungan harian cocok dengan totalnya', async () => {
  const { dataBulanan } = await import('../src/baru/laporanPdf.js'), x = dataBulanan(s, '2026-12')
  assert.equal(jumlah(x.keluar, k => k.belanja), x.r.keluar); assert.equal(jumlah(x.harian, d => d.c), x.r.nabung)
})
test('boleh beli: saldo, budget, dan jatah harian ikut ditimbang', () => {
  const r = { likuid: 1000000, alokasi: 900000, sisa: 500000, hariSisa: 6, jatah: 83000 }
  assert.deepEqual(timbang(r, 100000), { st: 'aman', sisa: 400000, hari: 5, jatah: 80000, biasa: 100000 })
  assert.equal(timbang(r, 400000).st, 'ketat'); assert.equal(timbang(r, 400000).jatah, 20000)
  assert.deepEqual([timbang(r, 600000).st, timbang(r, 600000).sisa], ['lewat', -100000])
  assert.equal(timbang(r, 1000001).st, 'saldo'); assert.equal(timbang({ ...r, alokasi: 0, sisa: 0 }, 100000).st, 'tanpa')
})
test('pertanyaan Oyen mengikuti catatan pengguna', () => {
  const a = pertanyaan(s, ringkas(s, KINI)); assert.ok(a.length >= 2 && a.length <= 3)
  assert.match(a[0], /Investasi/); assert.ok(a.some(x => /Motor/.test(x)))
})
test('jawaban Oyen menunjuk halaman yang dibahas, paling banyak dua', () => {
  assert.deepEqual(halamanDari('Cek **budget** makan dulu. Budget itu hampir habis, lalu isi goal Liburan. Laporan nanti.'), ['budget', 'goals'])
  assert.deepEqual(halamanDari('Halo, ada yang bisa kubantu?'), [])
})

test('panduan akun baru mencentang sendiri dari isi catatan', async () => {
  const { langkahPanduan } = await import('../src/baru/panduan.js')
  const kosong = { dompet: [{ id: 1, saldo: 0 }], kat: [{ alokasi: 0, sub: [] }], tx: [], rutin: [], goals: [], panduan: { lewat: [] } }
  const p = langkahPanduan(kosong)
  assert.deepEqual(p.langkah.map(x => x.k), ['saldo', 'budget', 'catat', 'rutin', 'goal']); assert.equal(p.beres, 0); assert.equal(p.kini.k, 'saldo')
  const q = langkahPanduan({ ...kosong, dompet: [{ id: 1, saldo: 5000 }], tx: [{ tipe: 'out' }], panduan: { lewat: ['budget'] } })
  assert.equal(q.beres, 3); assert.equal(q.kini.k, 'rutin'); assert.equal(q.langkah[1].lewat, true)
  assert.equal(langkahPanduan({ ...kosong, panduan: null }), null)
  const akhir = langkahPanduan({ dompet: [{ id: 1, saldo: 1 }], kat: [{ alokasi: 1, sub: [{ tempo: 5 }] }], tx: [{ tipe: 'out' }], rutin: [], goals: [{}], panduan: { lewat: [] } })
  assert.equal(akhir.kini, undefined); assert.equal(akhir.beres, 5)
})
test('sapaan pertama hanya untuk akun yang belum punya transaksi', async () => {
  const { temuan } = await import('../src/baru/temuan.js')
  const r = { kat: [], tx: [], alokasi: 0, masuk: 0, nabung: 0 }, s = { tx: [], goals: [], utang: [], rutin: [] }, h = { runtun: 0 }
  assert.equal(temuan(s, r, h, String)[0].id, 'mulai'); assert.equal(temuan({ ...s, tx: [{ tipe: 'out', tgl: '2026-07-01', jml: 1 }] }, r, h, String)[0].id, 'sepi')
})
