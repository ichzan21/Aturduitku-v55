import assert from 'node:assert/strict'
import test from 'node:test'
import { keBaru } from '../src/baru/jembatan.js'
import { ringkas, pengaruh, posisiAkhir, kabar, perKat, rekap } from '../src/baru/buku.js'
import { periode, periodeKini } from '../src/baru/uang.js'
import { cycleForDate, cycleRange } from '../src/budgetCycle.js'
import { normalizeBudgetPeriods } from '../src/budgetPeriods.js'
import { walletDeltasForTransaction, displayNumber as N } from '../src/financeLedger.js'
import { summarizeTransactions } from '../src/reportPeriod.js'
import { buildBudgetRealization } from '../src/budgetRealization.js'
import { akun, KINI } from './data-uji.mjs'

const lihat = (o = akun(), ui = {}) => keBaru(o, ui, KINI)
const tx = (s, id) => s.tx.find(t => t.id === id)

test('melihat data tidak mengubah data asli', () => {
  const o = akun(), salin = structuredClone(o); lihat(o); assert.deepEqual(o, salin)
})
test('setiap jenis transaksi lama punya padanan', () => {
  const s = lihat(), j = Object.fromEntries(s.tx.map(t => [t.id, t.tipe]))
  assert.deepEqual(j, { 101: 'in', 102: 'out', 103: 'tf', 104: 'nabung', 105: 'inves', 106: 'isi', 107: 'out', 108: 'balik', 109: 'pakai', 110: 'koreksi', 111: 'pinjam', 112: 'kembali', 113: 'out', 114: 'tik', 115: 'tim', 116: 'out', 117: 'out' })
})
test('id yang tersimpan sebagai teks tetap menunjuk dompet dan kategori yang benar', () => {
  const s = lihat(), t = tx(s, 102)
  assert.equal(t.dompet, 2); assert.equal(t.kat, 1); assert.equal(s.kat[1].dompet, 2)
})
test('nama yang diganti pengguna dan kategori bebas ikut tampil', () => {
  const s = lihat()
  assert.equal(tx(s, 102).ket, 'Kopi pagi'); assert.equal(tx(s, 117).namaKat, 'Hadiah'); assert.equal(tx(s, 117).kat, null); assert.equal(tx(s, 101).namaKat, 'Gaji')
})
test('perubahan saldo dompet sama dengan buku besar produksi untuk semua jenis', () => {
  const o = akun(), s = lihat(o)
  for (const t of o.txs) for (const d of s.dompet) assert.equal(pengaruh(tx(s, t.id), d.id), walletDeltasForTransaction(t).get(String(d.id)) || 0, `${t.tipe} di ${d.nama}`)
})
test('transaksi hanya bisa diubah penuh bila dulu juga bisa', () => {
  const s = lihat(), bisa = s.tx.filter(t => t.ubah).map(t => t.id).sort()
  assert.deepEqual(bisa, [101, 102, 103, 116, 117])
})
test('alokasi kategori adalah alokasi utama ditambah rinciannya', () => {
  const k = lihat().kat.find(k => k.id === 3)
  assert.equal(k.alokasi, 600000); assert.deepEqual(k.sub.map(x => [x.nama, x.alokasi]), [['Listrik', 200000], ['Internet', 300000]])
})
test('kelas Investasi tampil sebagai Tabungan dan ikon khusus pengguna dipertahankan', () => {
  const s = lihat()
  assert.equal(s.kat.find(k => k.id === 8).grup, 'Tabungan'); assert.equal(s.kat[0].ikon, 'makan'); assert.equal(s.kat[1].ikon, 'mobil'); assert.equal(s.kat.at(-1).ikon, '🐾')
})
test('piutang bisnis adalah uang yang akan diterima, dan catatan bertanda lunas dianggap lunas', () => {
  const s = lihat(), r = ringkas(s, KINI)
  assert.equal(r.utang, 900000); assert.equal(r.piutang, 850000)
  const l = s.utang.find(u => u.id === 44); assert.equal(l.bayar, l.jml)
})
test('tenggat kosong tidak merusak pemberitahuan', () => {
  const s = lihat(akun({ dismissedAlerts: {} })), r = ringkas(s, KINI)
  assert.equal(s.utang.find(u => u.id === 42).tempo, ''); assert.equal(s.goals[1].tempo, '')
  assert.ok(!kabar(s, r, KINI).some(x => x.judul.includes('Rani')))
})
test('ringkasan bulan memakai rumus produksi', () => {
  const o = akun(), r = ringkas(lihat(o), KINI), bulan = o.txs.filter(t => t.tgl.startsWith('2026-12')), p = summarizeTransactions(bulan, N)
  assert.equal(r.masuk, p.income); assert.equal(r.keluar, p.expense); assert.equal(r.nabung, p.future); assert.equal(r.bersih, p.net)
  const pakai = Object.values(buildBudgetRealization(bulan, o.budgets, N).totalsByBudget).reduce((a, b) => a + b, 0)
  assert.equal(r.terpakai, pakai); assert.equal(r.alokasi, 1000000 + 500000 + 600000 + 400000 + 1000000 + 50000); assert.equal(r.sisa, r.alokasi - pakai)
  const saldo = 6300000, aset = saldo + 350000 + 250000 + 900000
  assert.equal(r.likuid, saldo); assert.equal(r.bersihTotal, aset + 850000 - 900000)
})
test('skor keuangan memakai rumus produksi', () => {
  const r = ringkas(lihat(), KINI), rate = r.nabung / r.masuk * 100, d = r.terpakai > r.alokasi ? Math.max(0, 100 - (r.terpakai - r.alokasi) / r.alokasi * 100) : 100
  assert.equal(r.skor, Math.round((Math.min(rate / 20 * 100, 100) + d + Math.min(+(r.likuid / r.keluar).toFixed(1) / 6 * 100, 100)) / 3))
})
test('budget lewat memakai aturan produksi: tabungan dan investasi ikut dihitung', () => {
  const s = lihat(), r = ringkas(s, KINI)
  assert.equal(r.kat.find(k => k.id === 8).pakai, 900000)
  assert.equal(perKat(s, rekap(s.tx, '2026-12-01', '2026-12-31').tx).find(k => k.id === 1).pakai, 65000)
})
test('periode budget dinamai dari bulan mulainya, sama dengan data tersimpan', () => {
  for (const h of [1, 5, 25, 31]) for (const d of ['2026-02-28', '2026-03-01', '2026-12-24', '2026-12-25', '2027-01-04']) {
    const k = periodeKini(h, d), c = cycleRange(cycleForDate(d, h), h); assert.equal(k, cycleForDate(d, h)); assert.deepEqual(periode(k, h), [c.start, c.end])
  }
})
test('budget bulan berjalan dipakai walau bulan aktif tersimpan masih lama, dan tiap bulan punya budget sendiri', () => {
  const o = normalizeBudgetPeriods(akun({ bulan: 'Juli' })); o.budgetPeriods['2026-11'] = o.budgets.map(b => b.id === 1 ? { ...b, alokasi: '777000' } : b)
  const s = lihat(o)
  assert.equal(s.kat[0].alokasi, 777000); assert.equal(s.katUntuk('2026-07')[0].alokasi, 1000000); assert.equal(s.katUntuk('2026-12')[0].alokasi, 777000)
})
test('posisi mundur mengembalikan saldo sebelum transaksi, termasuk biaya transfer', () => {
  const o = akun(), s = lihat(o), x = posisiAkhir(s, '2026-11-30')
  for (const d of x.dompet) { const n = N(o.dompet.find(y => y.id === d.id).saldo), b = o.txs.filter(t => t.tgl > '2026-11-30').reduce((a, t) => a + (walletDeltasForTransaction(t).get(String(d.id)) || 0), 0); assert.equal(d.saldo, n - b) }
  assert.equal(x.goals[0].kumpul, 0); assert.equal(x.amplop[0].isi, 0); assert.equal(x.amplop[0].pakai, 0)
})
test('riwayat nilai aset dibangun dari pembelian yang tercatat', () => {
  assert.deepEqual(lihat().aset[0].riwayat, [{ tgl: '', nilai: 500000 }, { tgl: '2026-12-05', nilai: 900000 }])
})
test('transaksi rutin tahu bulan mana yang sudah dicatat', () => {
  const s = lihat(); assert.deepEqual(s.rutin.map(x => [x.id, x.tipe, x.hari, x.akhir]), [[51, 'out', 25, '2026-11'], [52, 'in', 1, '2026-12']])
})
test('pengaturan perangkat dan akun digabung tanpa mengubah data', () => {
  const s = lihat(akun({ tampilan: { menu: ['home'], urut: ['skor'] } }), { tema: 'gelap', sembunyi: true, bahasa: 'en', email: 'a@b.id', aktif: 2 })
  assert.equal(s.aktif, 2); assert.deepEqual([s.set.tema, s.set.sembunyi, s.set.bahasa, s.set.email, s.set.mulai, s.set.darurat, s.set.uang], ['gelap', true, 'en', 'a@b.id', 1, 30000000, 'IDR'])
  assert.deepEqual(s.set.menu, ['home']); assert.deepEqual(s.set.urut, ['skor']); assert.equal(lihat(akun(), { aktif: 999 }).aktif, 1)
})
test('data yang rusak atau kosong tidak membuat halaman gagal', () => {
  const s = lihat(akun({ txs: [{ id: 1, tipe: 'aneh', ket: null, jml: 'x' }, { tipe: 'pengeluaran', tgl: 'kapan', jml: '10' }], dompet: [], goals: [{ id: 1, nama: 'x', target: '0' }], utang: [{ id: 1, tipe: 'utang', nama: 'x', jml: '10', tempo: 'nanti' }], budgets: [], amplop: [], asetTetap: [], habits: [], recurring: [] }))
  const r = ringkas(s, KINI); assert.ok(Number.isFinite(r.skor)); assert.ok(s.tx.every(t => /^\d{4}-\d\d-\d\d$/.test(t.tgl))); kabar(s, r, KINI)
})
