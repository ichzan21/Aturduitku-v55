import assert from 'node:assert/strict'
import test from 'node:test'
import { lakukan } from '../src/baru/pembukuan.js'
test('tutup buku lintas tahun tidak mengubah data selain ringkasan', () => {
  const awal = akun({ txs: [
    { id: 1, tipe: 'pemasukan', jml: '45000', tgl: '2026-12-01', dompetId: 1 },
    { id: 2, tipe: 'pengeluaran', jml: '12000', tgl: '2026-12-31', dompetId: 1 },
    { id: 3, tipe: 'pengeluaran', jml: '1000', tgl: '2027-01-01', dompetId: 1 },
  ], budgetStartDay: 27, tutup: [{ ym: '2026-12', masuk: 0, keluar: 0 }] })
  const salinan = structuredClone(awal)
  const aksi = { type: 'tutupBuku', ym: '2026-12', masuk: 45000, keluar: 12000 }
  const run = a => lakukan(awal, a, { kini: '2027-01-03' })
  assert.deepEqual(run(aksi).state, { ...salinan, tutup: [{ ym: aksi.ym, masuk: 45000, keluar: 12000 }], prevPemasukan: '45000', prevPengeluaran: '12000' })
  assert.ok(run({ ...aksi, masuk: 0 }).error)
  assert.ok(run({ ...aksi, ym: '2027-02', masuk: 0, keluar: 0 }).error)
  assert.deepEqual(awal, salinan)
})

import { keBaru } from '../src/baru/jembatan.js'
import { budgetsForPeriod, normalizeBudgetPeriods } from '../src/budgetPeriods.js'
import { displayNumber as N, walletDeltasForTransaction } from '../src/financeLedger.js'
import { akun, KINI } from './data-uji.mjs'

const ID = 9000000000001
const jalan = (a, o = akun()) => { const beku = structuredClone(o), x = lakukan(o, a, { kini: KINI, id: ID }); assert.deepEqual(o, beku, 'data lama tidak boleh diubah langsung'); return x }
const berhasil = (a, o) => { const x = jalan(a, o); assert.equal(x.error, undefined, x.error); return x.state }
const gagal = (a, pola, o) => { const x = jalan(a, o); assert.match(x.error || '', pola); assert.equal(x.state, undefined) }
const saldo = (o, id) => N(o.dompet.find(d => String(d.id) === String(id)).saldo)
const punya = (tx, harap) => { for (const k in harap) assert.deepEqual(tx[k], harap[k], k) }

test('uang keluar tersimpan seperti aplikasi asli', () => {
  const o = berhasil({ type: 'tx', tx: { tipe: 'out', tgl: '2026-12-27', ket: '  Nasi   goreng ', jml: 30000, dompet: 1, kat: 1 } })
  punya(o.txs[0], { id: ID, tipe: 'pengeluaran', tgl: '2026-12-27', ket: 'Nasi goreng', jml: '30000', katId: 1, customKat: '', dompetId: 1, dompetTo: '', biaya: '', budgetExcluded: false }); assert.equal(saldo(o, 1), 4970000)
})
test('uang keluar tanpa kategori budget tercatat di luar budget', () => punya(berhasil({ type: 'tx', tx: { tipe: 'out', tgl: KINI, ket: 'Sumbangan', jml: 5000, dompet: 1, kat: null } }).txs[0], { katId: '', customKat: 'Di luar budget', budgetExcluded: true }))
test('kategori Lainnya butuh nama kategori', () => {
  gagal({ type: 'tx', tx: { tipe: 'out', tgl: KINI, ket: 'x', jml: 5000, dompet: 1, kat: 9 } }, /kategori lainnya/i)
  punya(berhasil({ type: 'tx', tx: { tipe: 'out', tgl: KINI, ket: 'x', jml: 5000, dompet: 1, kat: 9, namaKat: ' Laundry ' } }).txs[0], { katId: 9, customKat: 'Laundry' })
  gagal({ type: 'tx', tx: { tipe: 'in', tgl: KINI, ket: 'x', jml: 5000, dompet: 1, masuk: 'Lainnya' } }, /kategori lainnya/i)
})
test('pemasukan menebak kategori bila tidak dipilih', () => {
  punya(berhasil({ type: 'tx', tx: { tipe: 'in', tgl: KINI, ket: 'Bonus akhir tahun', jml: 5000, dompet: 2 } }).txs[0], { tipe: 'pemasukan', katId: 'Bonus', incomeCategoryAuto: true, dompetId: 2 })
  punya(berhasil({ type: 'tx', tx: { tipe: 'in', tgl: KINI, ket: 'Bonus akhir tahun', jml: 5000, dompet: 2, masuk: 'Bisnis' } }).txs[0], { katId: 'Bisnis', incomeCategoryAuto: false })
})
test('transfer memotong biaya dari dompet asal saja', () => {
  const o = berhasil({ type: 'tx', tx: { tipe: 'tf', tgl: KINI, ket: 'Isi', jml: 100000, biaya: 2500, dompet: 1, ke: 2 } })
  punya(o.txs[0], { tipe: 'transfer', biaya: '2500', dompetTo: 2, katId: '' }); assert.equal(saldo(o, 1), 4897500); assert.equal(saldo(o, 2), 400000)
  gagal({ type: 'tx', tx: { tipe: 'tf', tgl: KINI, ket: 'Isi', jml: 299000, biaya: 2500, dompet: 2, ke: 1 } }, /tidak cukup/i)
  gagal({ type: 'tx', tx: { tipe: 'tf', tgl: KINI, ket: 'Isi', jml: 1, dompet: 1, ke: 1 } }, /berbeda/i)
})
test('nominal kosong, dompet hilang, dan tanggal rusak ditolak', () => {
  gagal({ type: 'tx', tx: { tipe: 'out', tgl: KINI, jml: 0, dompet: 1, kat: 1 } }, /nominal/i)
  gagal({ type: 'tx', tx: { tipe: 'out', tgl: KINI, jml: 10, dompet: 77, kat: 1 } }, /dompet/i)
  gagal({ type: 'tx', tx: { tipe: 'out', tgl: '2026-13-40', jml: 10, dompet: 1, kat: 1 } }, /tanggal/i)
  gagal({ type: 'tx', tx: { tipe: 'out', tgl: KINI, jml: 99e6, dompet: 1, kat: 1 } }, /tidak cukup/i)
})
test('investasi menambah aset lama atau membuat aset baru', () => {
  const a = berhasil({ type: 'tx', tx: { tipe: 'inves', tgl: KINI, ket: 'Emas', jml: 100000, dompet: 1, aset: 21 } }); assert.equal(N(a.asetTetap[0].nilai), 1000000); punya(a.txs[0], { tipe: 'investasi', asetId: 21, katId: 8 })
  const b = berhasil({ type: 'tx', tx: { tipe: 'inves', tgl: KINI, ket: 'Saham', jml: 100000, dompet: 1 } }); punya(b.asetTetap[1], { id: ID + 1, nama: 'Saham', nilai: '100000' })
})
test('menyimpan banyak transaksi bersifat semua atau tidak sama sekali', () => {
  const o = berhasil({ type: 'banyak', tx: [{ tipe: 'in', tgl: KINI, ket: 'Gaji', jml: 100, dompet: 2 }, { tipe: 'out', tgl: KINI, ket: 'Kopi', jml: 300100, dompet: 2, kat: 1 }] })
  assert.equal(o.txs.length, akun().txs.length + 2); assert.equal(saldo(o, 2), 0); assert.equal(new Set(o.txs.map(t => t.id)).size, o.txs.length); assert.ok(o.txs[0].entryOrder && o.txs[0].createdAt)
  gagal({ type: 'banyak', tx: [{ tipe: 'in', tgl: KINI, ket: 'Gaji', jml: 100, dompet: 2 }, { tipe: 'out', tgl: KINI, ket: 'Kopi', jml: 400000, dompet: 2, kat: 1 }] }, /tidak cukup/i)
})
test('mengubah transaksi mengembalikan saldo lama lebih dulu dan menjaga data tambahannya', () => {
  const awal = akun(); awal.txs[1].importRef = 'GoPay|9'
  const o = berhasil({ type: 'edit', id: 102, tx: { tipe: 'out', tgl: '2026-12-03', ket: 'Kopi susu', jml: 30000, dompet: 1, kat: 1 } }, awal), t = o.txs.find(t => t.id === 102)
  punya(t, { ket: 'Kopi susu', displayName: '', jml: '30000', dompetId: 1, importRef: 'GoPay|9' }); assert.equal(saldo(o, 2), 325000); assert.equal(saldo(o, 1), 4970000)
  gagal({ type: 'edit', id: 104, tx: { tipe: 'out', tgl: KINI, ket: 'x', jml: 1, dompet: 1, kat: 1 } }, /fitur asalnya/i)
})
test('mengubah transaksi luar budget tetap menjaga nama kategorinya', () => punya(berhasil({ type: 'edit', id: 117, tx: { tipe: 'out', tgl: '2026-12-15', ket: 'Kado ibu', jml: 80000, dompet: 1, kat: null, namaKat: 'Hadiah' } }).txs.find(t => t.id === 117), { customKat: 'Hadiah', budgetExcluded: true, katId: '' }))
test('transaksi terhubung hanya bisa diganti namanya', () => {
  const t = berhasil({ type: 'nama', id: 104, nama: ' Tabungan  libur ' }).txs.find(t => t.id === 104); assert.equal(t.displayName, 'Tabungan libur'); assert.equal(t.ket, 'Nabung Goal: Liburan')
  assert.equal(berhasil({ type: 'nama', id: 102, nama: 'Kopi' }).txs.find(t => t.id === 102).displayName, '')
})
test('menghapus setiap jenis transaksi membalik dompet dan catatan yang terhubung', () => {
  for (const t of akun().txs) {
    if (t.id === 106) continue
    const o = berhasil({ type: 'hapus', id: t.id }), d = walletDeltasForTransaction(t)
    assert.ok(!o.txs.some(x => x.id === t.id)); for (const w of akun().dompet) assert.equal(saldo(o, w.id), N(w.saldo) - (d.get(String(w.id)) || 0), `${t.tipe} ${w.nama}`)
  }
  const g = berhasil({ type: 'hapus', id: 104 }).goals[0]; assert.equal(g.kumpul, '0')
  const p = berhasil({ type: 'hapus', id: 109 }).goals[0]; assert.equal(p.kumpul, '500000'); assert.equal(p.history.length, 1)
  assert.equal(N(berhasil({ type: 'hapus', id: 105 }).asetTetap[0].nilai), 500000)
  assert.equal(berhasil({ type: 'hapus', id: 107 }).amplop[0].terpakai, '0'); assert.equal(berhasil({ type: 'hapus', id: 108 }).amplop[0].alokasi, '300000')
  assert.deepEqual(berhasil({ type: 'hapus', id: 113 }).utang[0].cicilan, [])
})
test('isi amplop yang sudah terpakai tidak bisa dihapus', () => gagal({ type: 'hapus', id: 106 }, /sudah digunakan/i))
test('pakai amplop mengurangi amplop, bukan dompet', () => {
  const o = berhasil({ type: 'tx', tx: { tipe: 'out', tgl: KINI, ket: 'Soto', jml: 20000, amplop: 31, kat: 1 } })
  punya(o.txs[0], { tipe: 'pengeluaran', amplopId: 31, katId: 1, dompetId: 1 }); assert.equal(o.amplop[0].terpakai, '60000'); assert.equal(saldo(o, 1), 5000000)
  gagal({ type: 'tx', tx: { tipe: 'out', tgl: KINI, ket: 'Soto', jml: 250001, amplop: 31 } }, /amplop/i)
})
test('isi dan kembalikan amplop', () => {
  const o = berhasil({ type: 'tx', tx: { tipe: 'isi', jml: 50000, dompet: 2, amplop: 31, tgl: KINI } }); punya(o.txs[0], { tipe: 'alokasi_amplop', ket: 'Top-up Amplop: Makan', katId: '' }); assert.equal(o.amplop[0].alokasi, '340000'); assert.equal(saldo(o, 2), 250000)
  const b = berhasil({ type: 'tx', tx: { tipe: 'balik', jml: 50000, dompet: 2, amplop: 31, tgl: KINI } }); punya(b.txs[0], { tipe: 'pengembalian_amplop', envelopeReturn: true }); assert.equal(b.amplop[0].alokasi, '240000')
  gagal({ type: 'tx', tx: { tipe: 'balik', jml: 250001, dompet: 2, amplop: 31, tgl: KINI } }, /tidak cukup/i)
})
test('membuat amplop langsung memindahkan dana dari dompet', () => {
  const o = berhasil({ type: 'simpan', di: 'amplop', item: { nama: 'Jajan', ikon: 'belanja', isi: 70000, kat: 5, dompet: 1 } }), a = o.amplop.at(-1)
  punya(a, { id: ID, nama: 'Jajan', icon: 'SHOP', alokasi: '70000', terpakai: '0', katId: 5, dompetId: 1 }); punya(o.txs[0], { id: ID + 1, tipe: 'alokasi_amplop', ket: 'Isi Amplop: Jajan', amplopId: ID }); assert.equal(saldo(o, 1), 4930000)
  gagal({ type: 'simpan', di: 'amplop', item: { nama: 'Jajan', ikon: 'belanja', isi: 0, kat: 5, dompet: 1 } }, /nominal/i)
})
test('menutup amplop mengembalikan sisanya ke dompet yang dipilih', () => {
  const o = berhasil({ type: 'tutupAmplop', id: 31, dompet: 2 }); assert.equal(o.amplop.length, 0); punya(o.txs[0], { tipe: 'pengembalian_amplop', jml: '250000', dompetId: 2, locked: true }); assert.equal(saldo(o, 2), 550000)
})
test('memulai amplop baru menyisakan dana yang belum terpakai', () => { const a = berhasil({ type: 'segarAmplop', id: 31 }).amplop[0]; assert.equal(a.alokasi, '250000'); assert.equal(a.terpakai, '0') })
test('nabung ke goal memakai kategori Investasi dan mencatat riwayat', () => {
  const o = berhasil({ type: 'tx', tx: { tipe: 'nabung', jml: 100000, dompet: 2, goal: 11, tgl: KINI } }); punya(o.txs[0], { tipe: 'tabungan', ket: 'Nabung Goal: Liburan', goalId: 11, katId: 8 })
  assert.equal(o.goals[0].kumpul, '450000'); assert.deepEqual(o.goals[0].history.at(-1), { tgl: KINI, jml: '100000', dompetId: 2 }); assert.equal(o.goals[0].dompetId, 2)
})
test('memakai dana goal tidak menyentuh dompet dan wajib ada keterangan', () => {
  gagal({ type: 'tx', tx: { tipe: 'pakai', jml: 100000, goal: 11, tgl: KINI, ket: '' } }, /untuk apa/i); gagal({ type: 'tx', tx: { tipe: 'pakai', jml: 350001, goal: 11, tgl: KINI, ket: 'Hotel' } }, /tidak cukup/i)
  const o = berhasil({ type: 'tx', tx: { tipe: 'pakai', jml: 100000, goal: 11, tgl: KINI, ket: 'Hotel' } }); punya(o.txs[0], { tipe: 'pengeluaran', ket: 'Gunakan Goal: Liburan - Hotel', goalSpendId: 11 }); assert.equal(saldo(o, 1), 5000000); assert.equal(o.goals[0].kumpul, '250000'); punya(o.goals[0].history.at(-1), { tipe: 'penggunaan', txId: ID, ket: 'Hotel' })
})
test('menutup goal mengembalikan uangnya ke dompet, bukan menghilangkannya', () => {
  const o = berhasil({ type: 'tutupGoal', id: 11, dompet: 2 }); assert.ok(!o.goals.some(g => g.id === 11)); assert.equal(saldo(o, 2), 650000); punya(o.txs[0], { tipe: 'penyesuaian', adjustmentDelta: 350000 })
  // Kalau setorannya masih bisa dihapus, uangnya kembali dua kali.
  gagal({ type: 'hapus', id: 104 }, /sudah ditutup/i, o); gagal({ type: 'hapus', id: ID }, /otomatis/i, o)
})
test('goal baru dan ubah goal', () => {
  const o = berhasil({ type: 'simpan', di: 'goals', item: { nama: 'Laptop', ikon: 'laptop', target: 9e6, kumpul: 0, tempo: '2027-05-01', dompet: 1, rencana: 0 } }); punya(o.goals[0], { id: ID, nama: 'Laptop', target: '9000000', kumpul: '0', deadline: '2027-05-01', icon: '💻', dompetId: 1, history: [], selesai: false })
  const u = berhasil({ type: 'simpan', di: 'goals', item: { ...keBaru(akun(), {}, KINI).goals[0], target: 6e6 } }).goals[0]; punya(u, { id: 11, target: '6000000', kumpul: '350000', icon: '✈️' }); assert.equal(u.history.length, 2)
})
test('piutang baru mengurangi dompet atau goal sumbernya', () => {
  const a = berhasil({ type: 'simpan', di: 'utang', item: { nama: 'Budi', jenis: 'piutang', jml: 100000, tempo: '', penyedia: 'Lainnya', catatan: '', tgl: KINI, sumber: 'd:2' } })
  punya(a.utang[0], { id: ID, tipe: 'piutang', sourceType: 'wallet', sourceId: 2, lunas: false, cicilan: [], tempo: '', provider: '' }); punya(a.txs[0], { id: ID + 1, tipe: 'piutang_keluar', ket: 'Pinjamkan: Budi', piutangId: ID }); assert.equal(saldo(a, 2), 200000)
  const b = berhasil({ type: 'simpan', di: 'utang', item: { nama: 'Toko', jenis: 'bisnis', jml: 100000, tempo: '', tgl: KINI, sumber: 'g:11' } }); assert.equal(b.utang[0].tipe, 'piutangBisnis'); assert.equal(b.goals[0].kumpul, '250000'); punya(b.goals[0].history.at(-1), { tipe: 'piutang_keluar', jml: '-100000' }); assert.equal(b.txs.length, akun().txs.length)
  gagal({ type: 'simpan', di: 'utang', item: { nama: 'Budi', jenis: 'piutang', jml: 100000, tgl: KINI } }, /sumber/i); gagal({ type: 'simpan', di: 'utang', item: { nama: 'Budi', jenis: 'piutang', jml: 400000, tgl: KINI, sumber: 'd:2' } }, /tidak cukup/i)
})
test('utang baru tidak menyentuh saldo', () => { const o = berhasil({ type: 'simpan', di: 'utang', item: { nama: 'HP', jenis: 'utang', jml: 100000, tempo: '2027-01-05', penyedia: 'Kredivo', catatan: 'x', tgl: KINI } }); punya(o.utang[0], { tipe: 'utang', provider: 'Kredivo', ket: 'x', sourceType: '', sourceId: '' }); assert.deepEqual(o.dompet, akun().dompet) })
test('membayar utang dan menerima piutang', () => {
  const o = berhasil({ type: 'tx', tx: { tipe: 'out', utang: 41, jml: 900000, dompet: 1, tgl: KINI, kat: 1 } }), u = o.utang.find(u => u.id === 41); punya(o.txs[0], { debtId: 41, tipe: 'pengeluaran', ket: 'Bayar Utang/Cicilan: Motor', katId: '' }); assert.equal(u.lunas, true); punya(u.cicilan.at(-1), { txId: ID, jml: '900000' })
  gagal({ type: 'tx', tx: { tipe: 'out', utang: 41, jml: 900001, dompet: 1, tgl: KINI } }, /melebihi/i)
  const p = berhasil({ type: 'tx', tx: { tipe: 'in', utang: 43, jml: 700000, dompet: 2, tgl: KINI } }); punya(p.txs[0], { tipe: 'piutang_masuk', debtId: 43, piutangId: 43 }); assert.equal(saldo(p, 2), 1000000)
  const g = berhasil({ type: 'tx', tx: { tipe: 'in', utang: 43, jml: 700000, goal: 11, tgl: KINI } }); punya(g.txs[0], { tipe: 'piutang_masuk_goal', goalId: 11, dompetId: '' }); assert.equal(g.goals[0].kumpul, '1050000')
  assert.deepEqual(berhasil({ type: 'hapus', id: ID }, g).goals, akun().goals)
})
test('mengganti nama utang tidak memutus cicilan lama', () => {
  const awal = akun(); delete awal.txs.find(t => t.id === 113).debtId; delete awal.utang[0].cicilan[0].txId
  const o = berhasil({ type: 'simpan', di: 'utang', item: { ...keBaru(awal, {}, KINI).utang[0], nama: 'Motor baru' } }, awal); assert.equal(o.utang[0].nama, 'Motor baru'); assert.deepEqual(berhasil({ type: 'hapus', id: 113 }, o).utang[0].cicilan, [])
})
test('nominal utang tidak bisa diturunkan di bawah yang sudah dibayar, dan nominal piutang terkunci', () => {
  const s = keBaru(akun(), {}, KINI); gagal({ type: 'simpan', di: 'utang', item: { ...s.utang[0], jml: 99999 } }, /sudah dibayar/i); gagal({ type: 'simpan', di: 'utang', item: { ...s.utang[1], jml: 300000 } }, /piutang/i)
})
test('dompet baru, ubah dompet, dan hapus dompet', () => {
  punya(berhasil({ type: 'simpan', di: 'dompet', item: { nama: 'Jago', tipe: 'Bank', no: '99', saldo: 10, warna: 'mint' } }).dompet.at(-1), { id: ID, nama: 'Jago', norek: '99', saldo: '10', icon: 'BANK', warna: 'mint' })
  punya(berhasil({ type: 'simpan', di: 'dompet', item: { ...keBaru(akun(), {}, KINI).dompet[0], nama: 'BCA Utama' } }).dompet[0], { id: 1, nama: 'BCA Utama', saldo: '5000000', icon: 'BANK' })
  gagal({ type: 'buang', di: 'dompet', id: 1 }, /masih dipakai/i); assert.equal(berhasil({ type: 'buang', di: 'dompet', id: 1720000000003 }).dompet.length, 2)
})
test('cocokkan saldo memakai tanggal yang dipilih', () => {
  const o = berhasil({ type: 'cocok', id: 1, nilai: 4000000, tgl: KINI }); assert.equal(saldo(o, 1), 4000000); punya(o.txs[0], { tipe: 'penyesuaian', adjustmentDelta: -1000000, ket: 'Cocokkan saldo: BCA' }); gagal({ type: 'cocok', id: 1, nilai: 1, tgl: '2027-01-01' }, /tanggal/i)
})
test('budget diubah hanya untuk bulan yang dipilih, bulan lain tetap', () => {
  const awal = normalizeBudgetPeriods(akun({ bulan: 'Juli' })), k = keBaru(awal, {}, KINI).katUntuk('2026-11')[0]
  const o = berhasil({ type: 'simpan', di: 'kat', ym: '2026-11', item: { ...k, alokasi: 1500000 } }, awal), nilai = ym => N(budgetsForPeriod(o, ym)[0].alokasi)
  assert.equal(nilai('2026-07'), 1000000); assert.equal(nilai('2026-10'), 1000000); assert.equal(nilai('2026-11'), 1500000); assert.equal(o.bulan, 'Desember')
})
test('periode dengan tanggal mulai khusus tetap menulis ke bulan yang benar', () => {
  const o = berhasil({ type: 'set', set: { mulai: 25 } }); assert.equal(o.budgetStartDay, 25); assert.equal(o.budgetCursor, '2026-12')
  const k = keBaru(o, {}, KINI).katUntuk('2027-01')[0], b = berhasil({ type: 'simpan', di: 'kat', ym: '2027-01', item: { ...k, alokasi: 7 } }, o); assert.equal(N(budgetsForPeriod(b, '2027-01')[0].alokasi), 7); assert.equal(N(budgetsForPeriod(b, '2026-12')[0].alokasi), 1000000); assert.equal(b.budgetCursor, '2026-12')
})
test('rincian kategori disimpan tanpa menghitung dua kali', () => {
  const k = keBaru(akun(), {}, KINI).kat.find(k => k.id === 3), o = berhasil({ type: 'simpan', di: 'kat', item: { ...k, alokasi: 650000, sub: [k.sub[0], { nama: 'Air', alokasi: 50000 }] } }), b = o.budgets.find(b => b.id === 3)
  assert.equal(b.alokasi, '400000'); assert.deepEqual(b.sub.map(x => [x.nama, x.alokasi, x.emoji, x.tempo]), [['Listrik', '200000', '💡', '20'], ['Air', '50000', '📌', null]]); assert.equal(b.icon, 'BILL')
})
test('kategori baru, template pembagian, dan hapus kategori', () => {
  punya(berhasil({ type: 'simpan', di: 'kat', item: { nama: 'Sedekah', ikon: 'hadiah', grup: 'Kebutuhan', alokasi: 5, dompet: null, sub: [] } }).budgets.at(-1), { id: ID, kat: 'Sedekah', icon: '🎁', kelas: 'Kebutuhan', alokasi: '5', dompetId: '', sub: [] })
  const o = berhasil({ type: 'bagi', alokasi: { 1: 10, 3: 700000 } }); assert.equal(o.budgets[0].alokasi, '10'); assert.equal(o.budgets[2].alokasi, '200000')
  const h = berhasil({ type: 'buang', di: 'kat', id: 1 }); assert.ok(!h.budgets.some(b => b.id === 1)); assert.equal(h.txs.length, akun().txs.length)
})
test('bayar tagihan bulanan dari rincian budget', () => {
  const o = berhasil({ type: 'tx', tx: { tipe: 'out', tagihan: '3:0', jml: 200000, dompet: 1, tgl: KINI } }); punya(o.txs[0], { ket: 'Bayar tagihan: Listrik', billRef: '3:0', subKat: 'Listrik', katId: 3 }); assert.equal(keBaru(o, {}, KINI).kat.find(k => k.id === 3).sub[0].lunas, true)
})
test('kebiasaan: tambah, centang, lepas centang, hapus', () => {
  const o = berhasil({ type: 'simpan', di: 'habit', item: { nama: 'Baca', ikon: 'buku' } }); punya(o.habits[0], { id: ID, nama: 'Baca', icon: 'EDU', createdAt: KINI, active: true, doneDates: [], target: '1x per hari' })
  assert.deepEqual(berhasil({ type: 'centang', id: 61, tgl: '2026-12-01' }).habits[0].doneDates, ['2026-12-01', '2026-12-26', '2026-12-27']); assert.deepEqual(berhasil({ type: 'centang', id: 61, tgl: KINI }).habits[0].doneDates, ['2026-12-26']); assert.equal(berhasil({ type: 'buang', di: 'habit', id: 61 }).habits.length, 0)
})
test('aset: tambah, beli dari dompet, ubah nilai dengan riwayat', () => {
  punya(berhasil({ type: 'simpan', di: 'aset', item: { nama: 'Motor', nilai: 5 } }).asetTetap.at(-1), { id: ID, nama: 'Motor', nilai: '5' })
  const b = berhasil({ type: 'simpan', di: 'aset', item: { nama: 'Emas 2', nilai: 100000, dompet: 1 } }); punya(b.txs[0], { tipe: 'investasi', ket: 'Beli Aset: Emas 2', asetId: ID, katId: 8 }); assert.equal(saldo(b, 1), 4900000); assert.equal(b.asetTetap.at(-1).nilai, '100000'); assert.equal(b.asetTetap.at(-1).nama, 'Emas 2')
  const u = berhasil({ type: 'simpan', di: 'aset', item: { ...keBaru(akun(), {}, KINI).aset[0], nilai: 950000 } }).asetTetap[0]; punya(u, { nilai: '950000', ket: 'antam' }); assert.deepEqual(u.riwayat.at(-1), { tgl: KINI, nilai: 950000 })
})
test('rutin dicatat sekali per bulan dengan tanda yang sama', () => {
  const o = berhasil({ type: 'rutin', id: 51 }); punya(o.txs[0], { ket: '[Rutin] Musik', tgl: '2026-12-25', tipe: 'pengeluaran', katId: 9 }); assert.equal(o.processedRecurring['51_2026-12'], true); gagal({ type: 'rutin', id: 51 }, /sudah dicatat/i, o)
  punya(berhasil({ type: 'simpan', di: 'rutin', item: { nama: 'Kos', tipe: 'out', jml: 9, dompet: 1, kat: 3, hari: 31, aktif: true } }).recurring.at(-1), { id: ID, tipe: 'pengeluaran', jml: '9', katId: 3, hari: '31' })
  assert.equal(berhasil({ type: 'rutin', id: 51 }, akun({ recurring: [{ ...akun().recurring[0], hari: '31' }] })).txs[0].tgl, '2026-12-31')
})
test('transfer internal bisa ditandai dicek dan dilepas', () => {
  assert.ok(berhasil({ type: 'pasangan', ids: ['p1'], cek: true }).txs.filter(t => t.internalTransferPairId === 'p1').every(t => t.internalTransferReviewedAt)); const o = berhasil({ type: 'pasangan', ids: ['p1'] }); punya(o.txs.find(t => t.id === 114), { tipe: 'pengeluaran' }); punya(o.txs.find(t => t.id === 115), { tipe: 'pemasukan' })
})
test('impor mutasi: membuat dompet, menyamakan saldo akhir, dan tidak dobel saat diulang', () => {
  const baris = [{ tgl: '2026-12-20', ket: 'Kopi', jml: '10000', tipe: 'pengeluaran', katId: 1, importRef: 'BRI|0|2026-12-20|pengeluaran|10000|kopi' }, { tgl: '2026-12-21', ket: 'Gaji', jml: '50000', tipe: 'pemasukan', importRef: 'BRI|1|2026-12-21|pemasukan|50000|gaji' }]
  const a = { type: 'impor', baris, dompet: null, opsi: { createWallet: { tipe: 'Bank', nama: 'BRI', norek: '', saldo: '0' }, provider: 'BRI', replaceImportedPeriod: true, periodStart: '2026-12-20', periodEnd: '2026-12-21', closingBalance: 140000, currency: 'IDR' } }
  const o = berhasil(a), d = o.dompet.at(-1); assert.equal(d.nama, 'BRI'); assert.equal(d.saldo, '140000'); assert.equal(o.txs.length, akun().txs.length + 2)
  const l = berhasil({ ...a, dompet: d.id }, o); assert.equal(l.txs.length, o.txs.length); assert.equal(l.dompet.length, o.dompet.length); assert.equal(l.dompet.at(-1).saldo, '140000')
})
test('ganti mata uang: ganti simbol saja, atau kalikan semua nominal', () => {
  const a = berhasil({ type: 'mata', ke: 'MYR', kali: null }); assert.equal(a.currency, 'MYR'); assert.deepEqual(a.dompet, akun().dompet)
  const awal = normalizeBudgetPeriods(akun()), b = berhasil({ type: 'mata', ke: 'MYR', kali: 1 / 10000 }, awal); assert.equal(saldo(b, 1), 500); assert.equal(N(b.txs[0].jml), 800); assert.equal(N(b.budgetPeriods['2026-12'][0].alokasi), 100); assert.equal(N(b.utang[0].cicilan[0].jml), 10); assert.equal(N(b.goals[0].history[0].jml), 50); assert.equal(N(b.txs[9].adjustmentDelta), -.7); assert.equal(N(b.targetDana), 3000)
})
test('pengaturan, tutup buku, pemeriksaan, dan pemberitahuan', () => {
  assert.equal(berhasil({ type: 'set', set: { darurat: 5 } }).targetDana, '5'); assert.deepEqual(berhasil({ type: 'set', set: { menu: ['home'] } }).tampilan, { menu: ['home'] }); assert.equal(berhasil({ type: 'atur', nilai: { nama: ' Ani ' } }).name, 'Ani')
  const o = berhasil({ type: 'atur', nilai: { tutup: [{ ym: '2026-12', masuk: 7, keluar: 3 }] } }); punya(o, { prevPemasukan: '7', prevPengeluaran: '3' }); assert.deepEqual(berhasil({ type: 'atur', nilai: { tepis: ['k1', 'k2'] } }).dismissedAlerts, { k1: true, k2: true })
})
test('aksi yang tidak dikenal ditolak, tidak diam-diam mengubah data', () => { gagal({ type: 'entah' }, /./); gagal({ type: 'atur', nilai: { dompet: [] } }, /./); gagal({ type: 'ganti', state: {} }, /./) })
test('menggeser urutan transaksi di tanggal yang sama', () => {
  const awal = akun({ txs: [{ id: 1, tipe: 'pengeluaran', tgl: KINI, ket: 'a', jml: '1', dompetId: 1 }, { id: 2, tipe: 'pengeluaran', tgl: KINI, ket: 'b', jml: '1', dompetId: 1 }] }); assert.deepEqual(keBaru(awal, {}, KINI).tx.map(t => t.id), [2, 1]); assert.deepEqual(keBaru(berhasil({ type: 'geser', id: 1, arah: 'up' }, awal), {}, KINI).tx.map(t => t.id), [1, 2])
})
test('mode simulasi tampilan memberi angka yang sama dengan data yang disimpan', async () => {
  const { terap, periksa } = await import('../src/baru/buku.js'), s = keBaru(akun(), {}, KINI)
  for (const t of [{ tipe: 'out', jml: 1000, dompet: 1, kat: 1 }, { tipe: 'in', jml: 1000, dompet: 2 }, { tipe: 'tf', jml: 1000, biaya: 10, dompet: 1, ke: 2 }, { tipe: 'nabung', jml: 1000, dompet: 1, goal: 11 }, { tipe: 'isi', jml: 1000, dompet: 1, amplop: 31 }, { tipe: 'pakai', jml: 1000, goal: 11, ket: 'x' }]) {
    const d = { tgl: KINI, ket: 'x', ...t }; assert.equal(periksa(s, d), null); const x = terap(s, d), y = keBaru(berhasil({ type: 'tx', tx: d }), {}, KINI)
    assert.deepEqual(x.dompet.map(d => d.saldo), y.dompet.map(d => d.saldo)); assert.deepEqual(x.goals.map(g => g.kumpul), y.goals.map(g => g.kumpul)); assert.deepEqual(x.amplop.map(a => a.isi - a.pakai), y.amplop.map(a => a.isi - a.pakai))
  }
})
