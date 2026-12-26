import assert from 'node:assert/strict'
import test from 'node:test'
import { keBaru } from '../src/baru/jembatan.js'
import { anggaran, jumlah, katSemua, luarBudget, perKat, porsi, rekap, ringkas, sisaWaktu, teratas } from '../src/baru/buku.js'
import { bacaPeriode } from '../src/baru/temuan.js'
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
