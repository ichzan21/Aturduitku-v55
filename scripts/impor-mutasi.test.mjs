import assert from 'node:assert/strict'
import test from 'node:test'
import { lakukan } from '../src/baru/pembukuan.js'
import { keBaru } from '../src/baru/jembatan.js'
import { katKe, tebak } from '../src/baru/buku.js'
import { pakaiUang } from '../src/baru/uang.js'
import { bacaTeks, susunImpor, tandai } from '../src/baru/impor/mutasi.js'
import { displayNumber as N } from '../src/financeLedger.js'
import { akun, KINI } from './data-uji.mjs'

pakaiUang('IDR')
const lihat = (o = akun()) => keBaru(o, {}, KINI)
const baris = (x = {}) => ({ tgl: '2026-12-20', ket: 'QRIS KOPI', jml: 20000, tipe: 'out', kat: 1, ref: 'BCA|0|2026-12-20|pengeluaran|20000|qris kopi', ...x })
const impor = (o, p) => { const x = lakukan(o, susunImpor(lihat(o), { dompet: 1, baris: [], ...p }), { kini: KINI, id: 9000000000001 }); assert.equal(x.error, undefined, x.error); return x }

test('kategori tebakan mengikuti id kategori milik akun, bukan nomor bawaan', () => {
  const o = akun({ budgets: [{ id: 77, kat: 'Makan & Minum', icon: 'FOOD', kelas: 'Kebutuhan', alokasi: '1', sub: [] }, { id: 88, kat: 'Lainnya', icon: 'ETC', kelas: 'Kebutuhan', alokasi: '0', sub: [] }] })
  assert.equal(tebak(lihat(o), 'kopi 25rb').kat, 77); assert.equal(tebak(lihat(o), 'bensin 25rb').kat, 88); assert.equal(tebak(lihat(o), 'gaji 5jt').kat, null)
  assert.equal(katKe(lihat(akun({ budgets: [{ id: 5, kat: 'Kucing', icon: 'ETC', kelas: 'Keinginan', alokasi: '1', sub: [] }] })), 'Belanja'), null)
})
test('baris mutasi disimpan dengan bentuk dan tanda impor aplikasi asli', () => {
  const { state: o } = impor(akun(), { baris: [baris(), baris({ tipe: 'in', jml: 50000, ket: 'GAJI', kat: null, ref: 'BCA|1|x' }), baris({ kat: null, ket: 'ZAKAT', ref: 'BCA|2|x' })] })
  const [a, b, c] = o.txs.slice(-3); assert.equal(a.tipe, 'pengeluaran'); assert.equal(a.katId, 1); assert.equal(a.importRef, baris().ref); assert.equal(b.tipe, 'pemasukan'); assert.equal(b.katId, 'Gaji'); assert.equal(c.budgetExcluded, true); assert.equal(N(o.dompet[0].saldo), 5010000)
})
test('baris yang pernah diimpor dikenali dan tidak dicatat dua kali', () => {
  const satu = impor(akun(), { baris: [baris()] }).state
  assert.deepEqual(tandai(lihat(satu), 1, [baris(), baris({ ref: 'BCA|9|lain' }), baris({ jml: 1, ref: 'BCA|1|y' })]), ['ada', 'baru', 'baru'])
  // Berkas dengan rentang lain memberi nomor baris berbeda, tetapi isinya sama.
  assert.deepEqual(tandai(lihat(satu), 1, [baris({ ref: 'BCA|7|geser' })]), ['mirip'])
  assert.equal(impor(satu, { baris: [baris()] }).state.txs.length, satu.txs.length)
})
test('saldo akhir bank dicocokkan di tanggal mutasi, catatan sesudahnya tetap dihitung', () => {
  const awal = akun({ txs: [{ id: 1, tipe: 'pengeluaran', tgl: '2026-12-25', ket: 'Sesudah', jml: '30000', dompetId: 1, katId: 1 }] })
  const { state: o, info } = impor(awal, { baris: [baris()], akhir: 1000000, sampai: '2026-12-20' }); assert.equal(N(o.dompet[0].saldo), 970000); assert.equal(info.koreksi, 1000000 - 5000000 - 30000 + 20000)
  assert.equal(impor(o, { baris: [baris()], akhir: 1000000, sampai: '2026-12-20' }).info.koreksi, 0)
})
test('dompet baru dibuat dengan saldo awal dari bank', () => {
  const { state: o, info } = impor(akun(), { dompet: 'baru', baru: { nama: 'BRI', tipe: 'Bank', no: '' }, penyedia: 'BRI', awal: 100000, baris: [baris()], akhir: 80000, sampai: '2026-12-20' })
  assert.equal(o.dompet.at(-1).nama, 'BRI'); assert.equal(N(o.dompet.at(-1).saldo), 80000); assert.equal(info.koreksi, 0); assert.equal(info.dompet, o.dompet.at(-1).id)
})
test('berkas CSV terbaca dengan nama kategori dan tanda impor yang tetap', () => {
  const h = bacaTeks('Tanggal,Keterangan,Debit,Kredit,Saldo\n01/12/2026,GOFOOD NASI,25000,,975000\n02/12/2026,GAJI PT ABC,,5000000,5975000', false)
  assert.equal(h.baris.length, 2); assert.equal(h.baris[0].namaKat, 'Makan & Minum'); assert.match(h.baris[0].ref, /\|1\|2026-12-01\|pengeluaran\|25000\|gofood nasi$/); assert.equal(h.baris[1].tipe, 'in')
})

test('catat cepat yang kategorinya tidak dikenali tetap bisa disimpan', () => {
  for (const [q, nama] of [['uji simpan 1000 bca', /uji simpan/i], ['1000 bca', /\S/]]) {
    const o = akun(), b = tebak(lihat(o), q), x = lakukan(o, { type: 'tx', tx: b }, { kini: KINI, id: 9000000000001 })
    assert.equal(x.error, undefined, x.error); assert.equal(x.state.txs[0].katId, 9); assert.match(x.state.txs[0].customKat, nama)
  }
  assert.ok(!tebak(lihat(), 'kopi 25rb').namaKat)
})
