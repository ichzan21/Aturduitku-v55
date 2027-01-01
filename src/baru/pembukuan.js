// Semua perubahan data akun lewat sini. Bentuk catatannya sama dengan yang ditulis aplikasi sebelumnya,
// jadi akun lama, cadangan, dan server tetap cocok. Tidak pernah mengubah objek aslinya.
// lakukan(data, aksi) mengembalikan { state } bila berhasil atau { error } berisi kalimat untuk pengguna.
import { applyTransactionToWallets, confirmInternalTransferPair, displayNumber as N, findWallet, pairImportedInternalTransfers, reconcileImportedStatement, replaceTransactionInWallets, sameId, transactionValidationError, unlinkInternalTransferPair } from '../financeLedger.js'
import { budgetsForDate, updateBudgetPeriods } from '../budgetPeriods.js'
import { budgetDay, cycleForDate } from '../budgetCycle.js'
import { prepareExpenseTransactionCategory } from '../budgetRealization.js'
import { isDebtPayment, reverseDebtPayment } from '../debtPayments.js'
import { returnEnvelopeFunds, reverseEnvelopeReturn } from '../envelopeReturn.js'
import { isOutstandingDebt, remainingDebtAmount } from '../financialNotifications.js'
import { recordInvestment } from '../investmentTransaction.js'
import { KAT_IN, inferIncomeCategory, normalizeIncomeTransaction } from '../incomeCategory.js'
import { resolveExpenseCategory } from '../transactionCategory.js'
import { roundMoney, storeMoney } from '../moneyValue.js'
import { reconcileWalletBalance } from '../walletReconciliation.js'
import { moveTransactionWithinDate } from '../transactionList.js'
import { findWalletForProvider } from '../bankImport.js'
import { normalizeCurrency } from '../moneyFormat.js'
import { bisaUbah, ikonBaru, ikonLama, namaTx, padaKini, arahkan, tanggalSah, keBaru } from './jembatan.js'
import { PENYEDIA } from './data.js'
import { iso, rp, MATA, periode } from './uang.js'
import { rekap } from './buku.js'
import { T } from './bahasa.js'

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const IKON_DOMPET = { Bank: 'BANK', 'E-Wallet': 'PAY', Tunai: 'CASH', Investasi: 'INV', Lainnya: 'PAY' }
class Tolak extends Error {}
const tolak = pesan => { throw new Tolak(pesan) }
const rapi = (v, n = 120) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, n)
const cari = (a, id) => (a || []).find(x => sameId(x.id, id))
const ganti = (a, id, fn) => a.map(x => sameId(x.id, id) ? { ...x, ...fn(x) } : x)
const waktu = tgl => ({ bulan: BULAN[+tgl.slice(5, 7) - 1], tahun: tgl.slice(0, 4) })
const nominal = n => { const v = N(n); return v > 0 && Number.isFinite(v) ? v <= 1e13 ? v : tolak(T`Nominal terlalu besar.`) : tolak(T`Isi nominal lebih dari nol.`) }
const tanggal = (v, kini) => v === undefined ? kini : tanggalSah(v) || tolak(T`Pilih tanggal yang benar.`)
const dompetAda = (o, id) => findWallet(o.dompet, id) || tolak(T`Pilih dompet dulu.`)
const cukup = (d, n) => N(d.saldo) >= n || tolak(T`Saldo ${d.nama} tidak cukup.`)
const catat = (o, t, arah = 1) => ({ ...o, dompet: applyTransactionToWallets(o.dompet, t, arah), txs: arah === 1 ? [t, ...o.txs] : o.txs })
const investasi = (o, tgl) => budgetsForDate(o, tgl).find(b => String(b.kat).toLowerCase() === 'investasi')?.id ?? ''
const SALAH = { wallet_not_found: () => T`Pilih dompet dulu.`, same_wallet: () => T`Pilih dompet tujuan yang berbeda.`, insufficient_funds: () => T`Saldo dompet tidak cukup.`, invalid_amount: () => T`Isi nominal lebih dari nol.` }
const salah = k => (SALAH[k] || (() => T`Transaksi ini belum bisa disimpan. Periksa lagi isinya.`))()
const AMPLOP = { insufficient_envelope_funds: () => T`Sisa amplop tidak cukup.`, insufficient_funds: () => T`Saldo dompet tidak cukup untuk membatalkan pengembalian ini.`, wallet_not_found: () => T`Pilih dompet dulu.`, invalid_amount: () => T`Isi nominal lebih dari nol.` }
const amplopSalah = k => (AMPLOP[k] || (() => T`Dana belum dipindahkan. Periksa nominal dan isi amplopnya.`))()
// Catatan lama belum menyimpan id tujuannya dan dicocokkan lewat nama. Sebelum namanya diganti, id-nya ditulis dulu.
const NAMA_LAMA = t => String(t.ket || '').split(':').slice(1).join(':').trim().toLowerCase()
const kaitkan = (txs, cocok, kunci, x) => txs.map(t => cocok(t) && !t[kunci] && NAMA_LAMA(t) === String(x.nama || '').trim().toLowerCase() ? { ...t, [kunci]: x.id } : t)

// Satu transaksi biasa (masuk, keluar, transfer) dari isian tampilan ke bentuk tersimpan.
const susunTx = (o, t, id, kini, bebas) => {
  const tgl = tanggal(t.tgl, kini), jml = storeMoney(nominal(t.jml)), dasar = { id, tgl, ket: rapi(t.ket), jml, customKat: '', subKat: '', dompetId: findWallet(o.dompet, t.dompet)?.id ?? '', dompetTo: '', biaya: '', goalId: '', ...waktu(tgl) }
  if (t.tipe === 'tf') { if (N(t.biaya) < 0) tolak(T`Biaya transfer tidak boleh minus.`); return { ...dasar, tipe: 'transfer', katId: '', dompetTo: findWallet(o.dompet, t.ke)?.id ?? '', biaya: N(t.biaya) ? storeMoney(t.biaya) : '' } }
  const nama = rapi(t.namaKat, 40)
  if (t.tipe === 'in') {
    const pilih = KAT_IN.includes(t.masuk) ? t.masuk : ''
    if (pilih === 'Lainnya' && !nama && !bebas) tolak(T`Isi nama kategori lainnya dulu.`)
    return { ...dasar, tipe: 'pemasukan', katId: pilih || inferIncomeCategory(dasar.ket) || 'Lainnya', customKat: pilih === 'Lainnya' ? nama : '', incomeCategoryAuto: !pilih }
  }
  const budget = budgetsForDate(o, tgl), b = cari(budget, t.kat)
  if (b?.kat === 'Lainnya' && !nama && !bebas) tolak(T`Isi nama kategori lainnya dulu.`)
  return prepareExpenseTransactionCategory({ ...dasar, tipe: 'pengeluaran', katId: t.kat ?? '', customKat: nama || (b ? '' : cari(o.budgets, t.kat)?.kat || ''), subKat: b && t.sub ? t.sub : '' }, budget)
}

function transaksi(o, t, id, kini) {
  const tgl = tanggal(t.tgl, kini), dasar = { id, tgl, katId: '', ...waktu(tgl), entryOrder: id, createdAt: new Date().toISOString() }
  if (t.tagihan) {
    const [bid, i] = String(t.tagihan).split(':'), b = cari(budgetsForDate(o, tgl), bid), x = b?.sub?.[+i]; if (!x) tolak(T`Tagihan ini tidak ditemukan lagi.`)
    const jml = nominal(t.jml), d = dompetAda(o, t.dompet); cukup(d, jml)
    return catat(o, { ...dasar, tipe: 'pengeluaran', ket: `Bayar tagihan: ${x.nama}`, jml: storeMoney(jml), katId: b.id, subKat: x.nama, dompetId: d.id, billRef: `${b.id}:${+i}` })
  }
  if (t.utang) return cicil(o, t, dasar)
  if (t.tipe === 'out' && t.amplop) {
    const a = cari(o.amplop, t.amplop) || tolak(T`Amplop ini tidak ditemukan lagi.`), jml = nominal(t.jml)
    if (jml > roundMoney(N(a.alokasi) - N(a.terpakai))) tolak(T`Sisa amplop ${a.nama} tidak cukup.`)
    const kat = cari(budgetsForDate(o, tgl), t.kat ?? a.katId)?.id ?? (a.katId || cari(o.budgets, 9)?.id || '')
    return { ...o, amplop: ganti(o.amplop, a.id, () => ({ terpakai: storeMoney(N(a.terpakai) + jml) })), txs: [{ ...dasar, tipe: 'pengeluaran', ket: rapi(t.ket) || `Pakai Amplop: ${a.nama}`, jml: storeMoney(jml), dompetId: a.dompetId || o.dompet[0]?.id || '', amplopId: a.id, katId: kat }, ...o.txs] }
  }
  switch (t.tipe) {
    case 'in': case 'out': case 'tf': {
      const x = { ...susunTx(o, t, id, kini), entryOrder: id, createdAt: dasar.createdAt }, e = transactionValidationError(o.dompet, x); if (e) tolak(salah(e))
      return catat(o, x)
    }
    case 'inves': {
      const aset = cari(o.asetTetap, t.aset), ket = rapi(t.ket) || aset?.nama || tolak(T`Isi nama investasinya dulu.`), d = dompetAda(o, t.dompet), jml = nominal(t.jml), kat = t.kat === null ? '' : cari(budgetsForDate(o, tgl), t.kat)?.id ?? investasi(o, tgl); cukup(d, jml)
      const n = recordInvestment(o, { ...dasar, ket, jml: storeMoney(jml), customKat: '', subKat: '', dompetId: d.id, katId: kat, asetId: aset?.id ?? id + 1 })
      return aset?.riwayat ? { ...n, asetTetap: ganti(n.asetTetap, aset.id, a => ({ riwayat: [...a.riwayat.filter(r => r.tgl !== tgl), { tgl, nilai: N(a.nilai) }] })) } : n
    }
    case 'isi': {
      const a = cari(o.amplop, t.amplop) || tolak(T`Amplop ini tidak ditemukan lagi.`), jml = nominal(t.jml), d = dompetAda(o, t.dompet); cukup(d, jml)
      return catat({ ...o, amplop: ganti(o.amplop, a.id, () => ({ alokasi: storeMoney(N(a.alokasi) + jml) })) }, { ...dasar, tipe: 'alokasi_amplop', ket: `Top-up Amplop: ${a.nama}`, jml: storeMoney(jml), dompetId: d.id, amplopId: a.id })
    }
    case 'balik': { const x = returnEnvelopeFunds(o, { envelopeId: t.amplop, walletId: t.dompet, amount: nominal(t.jml), date: tgl, id }); return x.error ? tolak(amplopSalah(x.error)) : x.state }
    case 'nabung': {
      const g = cari(o.goals, t.goal) || tolak(T`Goal ini tidak ditemukan lagi.`), jml = nominal(t.jml), d = dompetAda(o, t.dompet); cukup(d, jml)
      return catat({ ...o, goals: ganti(o.goals, g.id, () => ({ dompetId: d.id, kumpul: storeMoney(N(g.kumpul) + jml), history: [...(g.history || []), { tgl, jml: storeMoney(jml), dompetId: d.id }] })) }, { ...dasar, tipe: 'tabungan', ket: `Nabung Goal: ${g.nama}`, jml: storeMoney(jml), dompetId: d.id, goalId: g.id, katId: investasi(o, tgl) })
    }
    case 'pakai': {
      // Uangnya sudah keluar dari dompet saat disetor, jadi memakainya tidak memotong dompet lagi.
      const g = cari(o.goals, t.goal) || tolak(T`Goal ini tidak ditemukan lagi.`), jml = nominal(t.jml), ket = rapi(t.ket) || tolak(T`Tulis dananya dipakai untuk apa.`)
      if (jml > N(g.kumpul)) tolak(T`Dana ${g.nama} tidak cukup.`)
      return { ...o, goals: ganti(o.goals, g.id, () => ({ kumpul: storeMoney(N(g.kumpul) - jml), history: [...(g.history || []), { tgl, jml: storeMoney(jml), dompetId: g.dompetId || '', tipe: 'penggunaan', ket, txId: id }] })), txs: [{ ...dasar, tipe: 'pengeluaran', ket: `Gunakan Goal: ${g.nama} - ${ket}`, jml: storeMoney(jml), dompetId: g.dompetId || '', goalSpendId: g.id, katId: resolveExpenseCategory(ket, budgetsForDate(o, tgl)).id }, ...o.txs] }
    }
  }
  return tolak(salah())
}

function cicil(o, t, dasar) {
  const u = cari(o.utang, t.utang); if (!u || !isOutstandingDebt(u)) tolak(T`Catatan ini sudah lunas atau tidak ditemukan.`)
  const terima = u.tipe !== 'utang', jml = nominal(t.jml); if (jml > remainingDebtAmount(u)) tolak(T`Nominal melebihi sisa tagihan.`)
  const g = terima && t.goal ? cari(o.goals, t.goal) || tolak(T`Goal ini tidak ditemukan lagi.`) : null, d = g ? null : dompetAda(o, t.dompet); if (!terima) cukup(d, jml)
  const x = { ...dasar, debtId: u.id, tipe: terima ? g ? 'piutang_masuk_goal' : 'piutang_masuk' : 'pengeluaran', ket: `${terima ? 'Terima Piutang/Cicilan' : 'Bayar Utang/Cicilan'}: ${u.nama}`, jml: storeMoney(jml), dompetId: d?.id ?? '', piutangId: terima ? u.id : '', goalId: g?.id ?? '' }
  const cicilan = [...(u.cicilan || []), { tgl: x.tgl, jml: x.jml, txId: x.id, dompetId: x.dompetId, goalId: x.goalId }], lunas = roundMoney(cicilan.reduce((a, c) => a + N(c.jml), 0)) >= N(u.jml)
  const n = { ...o, utang: ganti(o.utang, u.id, () => ({ cicilan, lunas })), goals: g ? ganti(o.goals, g.id, () => ({ kumpul: storeMoney(N(g.kumpul) + jml), history: [...(g.history || []), { tgl: x.tgl, jml: x.jml, tipe: 'pengembalian_piutang', ket: `Pengembalian piutang: ${u.nama}`, txId: x.id }] })) : o.goals }
  return d ? catat(n, x) : { ...n, txs: [x, ...o.txs] }
}

function hapusTx(o, id) {
  const t = cari(o.txs, id) || tolak(T`Transaksi ini tidak ditemukan lagi.`), jml = N(t.jml), nama = NAMA_LAMA(t)
  if (t.locked) tolak(T`Catatan otomatis ini tidak bisa dihapus.`)
  const kena = (kunci, x) => sameId(x.id, t[kunci]) || (!t[kunci] && nama && String(x.nama).toLowerCase() === nama)
  if (t.tipe === 'alokasi_amplop' && t.amplopId) { const a = cari(o.amplop, t.amplopId); if (!a || roundMoney(N(a.alokasi) - N(a.terpakai)) < jml) tolak(T`Dana amplop ini sudah digunakan atau dikembalikan. Batalkan pemakaiannya dulu.`) }
  if (t.tipe === 'tabungan' && t.goalId && !cari(o.goals, t.goalId) && o.txs.some(x => sameId(x.goalTutupId, t.goalId))) tolak(T`Goal ini sudah ditutup dan uangnya sudah kembali ke dompet.`)
  if (t.envelopeReturn) { const x = reverseEnvelopeReturn(o, t); return x.error ? tolak(amplopSalah(x.error)) : x.state }
  let balik; try { balik = reverseDebtPayment(o, t) } catch (e) { tolak(e.message) }
  let { goals } = balik, aset = o.asetTetap, amplop = o.amplop
  if (t.tipe === 'pengeluaran' && t.goalSpendId) goals = ganti(goals, t.goalSpendId, g => {
    const h = [...(g.history || [])]; let i = h.findIndex(x => x.txId && sameId(x.txId, t.id)); if (i < 0) i = h.findLastIndex(x => x.tipe === 'penggunaan' && N(x.jml) === jml && (!t.tgl || x.tgl === t.tgl)); if (i >= 0) h.splice(i, 1)
    return { kumpul: storeMoney(N(g.kumpul) + jml), history: h }
  })
  else if (t.tipe === 'pengeluaran' && t.amplopId) amplop = ganti(amplop, t.amplopId, a => ({ terpakai: storeMoney(Math.max(N(a.terpakai) - jml, 0)) }))
  else if (t.tipe === 'tabungan') goals = goals.map(g => { if (!kena('goalId', g)) return g; const h = [...(g.history || [])], i = h.findLastIndex(x => !x.tipe && N(x.jml) === jml && (!t.tgl || x.tgl === t.tgl)); if (i >= 0) h.splice(i, 1); return { ...g, kumpul: storeMoney(Math.max(N(g.kumpul) - jml, 0)), history: h } })
  else if (t.tipe === 'investasi') aset = aset.map(a => kena('asetId', a) ? { ...a, nilai: storeMoney(Math.max(N(a.nilai) - jml, 0)) } : a)
  else if (t.tipe === 'alokasi_amplop') amplop = amplop.map(a => kena('amplopId', a) ? { ...a, alokasi: storeMoney(Math.max(N(a.alokasi) - jml, N(a.terpakai))) } : a)
  const dompet = applyTransactionToWallets(o.dompet, t, -1)
  return { ...o, txs: pairImportedInternalTransfers(o.txs.filter(x => !sameId(x.id, t.id)), dompet).transactions, dompet, goals, utang: balik.utang, asetTetap: aset, amplop }
}

// Ubah budget satu bulan. Bulan yang dipilih dibuka dulu, diubah, lalu kembali ke bulan berjalan. Bulan lain tidak ikut berubah.
const ubahBudget = (o, ym, kini, fn) => {
  const sekarang = cycleForDate(kini, budgetDay(o.budgetStartDay)), x = arahkan(o, ym || sekarang, kini)
  return arahkan(updateBudgetPeriods(x, p => ({ ...p, budgets: fn(p.budgets) })), sekarang, kini)
}
const utama = (total, sub) => storeMoney(Math.max(0, roundMoney(N(total) - sub.reduce((a, x) => a + N(x.alokasi), 0))))
const ikonnya = (baru, lama) => lama !== undefined && ikonBaru(lama) === baru ? lama : ikonLama(baru)

const SIMPAN = {
  dompet(o, x, id, { kini }) {
    const nama = rapi(x.nama, 40) || tolak(T`Isi namanya dulu.`), isi = { nama, tipe: x.tipe, norek: x.no || '', ...(x.warna ? { warna: x.warna } : {}), polos: !!x.polos }
    const d = x.id != null && findWallet(o.dompet, x.id)
    if (!d) return { ...o, dompet: [...o.dompet, { ...isi, id, icon: IKON_DOMPET[x.tipe] || 'PAY', saldo: storeMoney(x.saldo || 0) }] }
    const n = { ...o, dompet: ganti(o.dompet, d.id, y => ({ ...isi, icon: y.tipe === x.tipe ? y.icon : IKON_DOMPET[x.tipe] || 'PAY' })) }
    return x.saldo != null && N(x.saldo) !== N(d.saldo) ? cocokkan(n, d.id, x.saldo, kini, kini, id) : n
  },
  kat(o, x, id, { kini, ym }) {
    const nama = rapi(x.nama, 40) || tolak(T`Isi namanya dulu.`), kelas = nama.toLowerCase() === 'investasi' || x.grup === 'Tabungan' ? 'Investasi' : x.grup
    return ubahBudget(o, ym, kini, a => {
      const lama = x.id != null && cari(a, x.id), sub = (x.sub || []).map(y => { const l = lama?.sub?.find(z => z.nama === y.nama); return { ...l, nama: rapi(y.nama, 40), emoji: y.emoji || l?.emoji || '📌', alokasi: storeMoney(y.alokasi || 0), tempo: y.tempo ? String(y.tempo) : null } })
      const isi = { kat: nama, icon: ikonnya(x.ikon, lama?.icon), kelas, alokasi: utama(x.alokasi, sub), dompetId: findWallet(o.dompet, x.dompet)?.id ?? '', sub }
      return lama ? ganti(a, lama.id, () => isi) : [...a, { id, ...isi }]
    })
  },
  amplop(o, x, id, { kini }) {
    const nama = rapi(x.nama, 40) || tolak(T`Isi namanya dulu.`), kat = cari(o.budgets, x.kat)?.id ?? '', a = x.id != null && cari(o.amplop, x.id)
    if (a) return { ...o, txs: kaitkan(o.txs, t => t.tipe === 'alokasi_amplop', 'amplopId', a), amplop: ganti(o.amplop, a.id, () => ({ nama, icon: ikonnya(x.ikon, a.icon), katId: kat, ...(findWallet(o.dompet, x.dompet) ? { dompetId: x.dompet } : {}) })) }
    const jml = nominal(x.isi), d = dompetAda(o, x.dompet); cukup(d, jml)
    return catat({ ...o, amplop: [...o.amplop, { id, nama, icon: ikonLama(x.ikon), warna: '#8B5CF6', dompetId: d.id, katId: kat, alokasi: storeMoney(jml), terpakai: '0' }] }, { id: id + 1, tipe: 'alokasi_amplop', tgl: kini, ket: `Isi Amplop: ${nama}`, jml: storeMoney(jml), dompetId: d.id, amplopId: id, katId: '', ...waktu(kini) })
  },
  goals(o, x, id) {
    const nama = rapi(x.nama, 60) || tolak(T`Isi namanya dulu.`), g = x.id != null && cari(o.goals, x.id), isi = { nama, target: storeMoney(nominal(x.target)), deadline: tanggalSah(x.tempo), icon: ikonnya(x.ikon, g?.icon), rencana: N(x.rencana) }
    if (g) return { ...o, txs: kaitkan(o.txs, t => t.tipe === 'tabungan', 'goalId', g), goals: ganti(o.goals, g.id, () => ({ ...isi, ...(findWallet(o.dompet, x.dompet) ? { dompetId: x.dompet } : {}) })) }
    return { ...o, goals: [{ ...isi, id, dompetId: dompetAda(o, x.dompet).id, kumpul: storeMoney(x.kumpul || 0), history: [], selesai: false }, ...o.goals] }
  },
  habit(o, x, id, { kini }) {
    const nama = rapi(x.nama, 60) || tolak(T`Isi namanya dulu.`), h = x.id != null && cari(o.habits, x.id), target = rapi(x.target, 40) || '1x per hari'
    return { ...o, habits: h ? ganti(o.habits, h.id, () => ({ nama, icon: ikonnya(x.ikon, h.icon), target, active: x.aktif !== false })) : [{ id, nama, icon: ikonLama(x.ikon), target, createdAt: kini, active: true, doneDates: [] }, ...(o.habits || [])] }
  },
  aset(o, x, id, { kini }) {
    const nama = rapi(x.nama, 60) || tolak(T`Isi namanya dulu.`), nilai = nominal(x.nilai), ket = rapi(x.ket), a = x.id != null && cari(o.asetTetap, x.id)
    if (a) {
      const beda = nilai !== N(a.nilai), lama = x.riwayat?.length ? x.riwayat : [{ tgl: '', nilai: N(a.nilai) }]
      return { ...o, txs: kaitkan(o.txs, t => t.tipe === 'investasi', 'asetId', a), asetTetap: ganti(o.asetTetap, a.id, () => ({ nama, nilai: storeMoney(nilai), ket, ...(beda ? { riwayat: [...lama.filter(r => r.tgl !== kini), { tgl: kini, nilai }] } : {}) })) }
    }
    const baru = { id, nama, nilai: storeMoney(nilai), ket }
    if (x.dompet == null) return { ...o, asetTetap: [...o.asetTetap, baru] }
    const d = dompetAda(o, x.dompet); cukup(d, nilai)
    return catat({ ...o, asetTetap: [...o.asetTetap, baru] }, { id: id + 1, tipe: 'investasi', tgl: kini, ket: `Beli Aset: ${nama}`, jml: baru.nilai, dompetId: d.id, asetId: id, katId: investasi(o, kini), ...waktu(kini) })
  },
  utang(o, x, id, { kini }) {
    const nama = rapi(x.nama, 60) || tolak(T`Isi namanya dulu.`), jml = nominal(x.jml), u = x.id != null && cari(o.utang, x.id), penyedia = x.penyedia && x.penyedia !== 'Lainnya' ? x.penyedia : PENYEDIA.find(p => p !== 'Lainnya' && nama.toLowerCase().includes(p.toLowerCase())) || ''
    const isi = { nama, jml: storeMoney(jml), tempo: tanggalSah(x.tempo), provider: penyedia, ket: rapi(x.catatan) }
    if (u) {
      const bayar = isOutstandingDebt(u) ? roundMoney(N(u.jml) - remainingDebtAmount(u)) : N(u.jml), beda = jml !== N(u.jml)
      if (beda && u.tipe !== 'utang') tolak(T`Nominal piutang tidak bisa diubah karena uangnya sudah keluar dari sumbernya. Hapus lalu catat ulang.`)
      if (beda && jml < bayar) tolak(T`Jumlah lebih kecil dari yang sudah dibayar.`)
      return { ...o, txs: kaitkan(o.txs, isDebtPayment, 'debtId', u), utang: ganti(o.utang, u.id, () => ({ ...isi, ...(beda ? { lunas: bayar >= jml } : {}) })) }
    }
    const tgl = tanggal(x.tgl, kini), beri = x.jenis === 'piutang' || x.jenis === 'bisnis', catatan = { ...isi, id, tipe: x.jenis === 'bisnis' ? 'piutangBisnis' : beri ? 'piutang' : 'utang', tgl, lunas: false, cicilan: [], sourceType: '', sourceId: '' }
    if (!beri) return { ...o, utang: [catatan, ...o.utang] }
    const [jenis, sid] = String(x.sumber || '').split(':'), d = jenis === 'd' && findWallet(o.dompet, sid), g = jenis === 'g' && cari(o.goals, sid)
    if (!d && !g) tolak(T`Pilih sumber dananya dulu.`)
    if (d) { cukup(d, jml); return catat({ ...o, utang: [{ ...catatan, sourceType: 'wallet', sourceId: d.id }, ...o.utang] }, { id: id + 1, tipe: 'piutang_keluar', tgl, ket: `Pinjamkan: ${nama}`, jml: isi.jml, dompetId: d.id, piutangId: id, ...waktu(tgl) }) }
    if (N(g.kumpul) < jml) tolak(T`Dana ${g.nama} tidak cukup.`)
    return { ...o, utang: [{ ...catatan, sourceType: 'goal', sourceId: g.id }, ...o.utang], goals: ganti(o.goals, g.id, () => ({ kumpul: storeMoney(N(g.kumpul) - jml), history: [...(g.history || []), { tgl, jml: storeMoney(-jml), tipe: 'piutang_keluar', ket: `Dipinjamkan: ${nama}` }] })) }
  },
  rutin(o, x, id) {
    const nama = rapi(x.nama, 60) || tolak(T`Isi namanya dulu.`), masuk = x.tipe === 'in', r = x.id != null && cari(o.recurring, x.id)
    const isi = { nama, tipe: masuk ? 'pemasukan' : 'pengeluaran', jml: storeMoney(nominal(x.jml)), katId: masuk ? x.masuk || inferIncomeCategory(nama) || 'Lainnya' : cari(o.budgets, x.kat)?.id ?? '', dompetId: dompetAda(o, x.dompet).id, hari: String(Math.max(1, Math.min(31, +x.hari || 1))), aktif: x.aktif !== false }
    return { ...o, recurring: r ? ganti(o.recurring, r.id, () => isi) : [...(o.recurring || []), { id, ...isi }] }
  },
}
const TEMPAT = { goals: 'goals', habit: 'habits', aset: 'asetTetap', utang: 'utang', rutin: 'recurring' }

const cocokkan = (o, id, nilai, tgl, kini, idTx) => { const x = reconcileWalletBalance(o, { walletId: id, actual: String(storeMoney(nilai)), date: tgl, today: kini, id: idTx }); return x.error ? tolak(T(x.error)) : x.state }

const tutupGoal = (o, a, id, kini) => {
  const g = cari(o.goals, a.id) || tolak(T`Goal ini tidak ditemukan lagi.`), n = { ...o, goals: o.goals.filter(x => x !== g) }, jml = N(g.kumpul)
  if (!(jml > 0)) return n
  const d = dompetAda(o, a.dompet)
  return catat(n, { id, tipe: 'penyesuaian', tgl: kini, ket: `Goal ditutup: ${g.nama}`, jml: storeMoney(jml), adjustmentDelta: jml, dompetId: d.id, goalTutupId: g.id, locked: true, katId: '', ...waktu(kini) })
}

// Semua nominal dikalikan kurs yang diisi pengguna, termasuk budget tiap bulan dan riwayat.
const kaliSemua = (o, kali, digit) => {
  const p = 10 ** digit, k = v => v === '' || v == null ? v : storeMoney(Math.round(N(v) * kali * p) / p), a = (x, ...kunci) => { const y = { ...x }; for (const f of kunci) if (f in y) y[f] = k(y[f]); return y }, m = (x, fn) => Array.isArray(x) ? x.map(fn) : x
  const budget = b => ({ ...a(b, 'alokasi'), sub: m(b.sub || [], x => a(x, 'alokasi')) }), angka = v => N(k(v))
  return {
    ...a(o, 'targetDana', 'prevPemasukan', 'prevPengeluaran'), dompet: m(o.dompet, x => a(x, 'saldo')), txs: m(o.txs, t => ({ ...a(t, 'jml', 'biaya'), ...(t.adjustmentDelta !== undefined ? { adjustmentDelta: angka(t.adjustmentDelta) } : {}) })),
    utang: m(o.utang, u => ({ ...a(u, 'jml'), cicilan: m(u.cicilan, c => a(c, 'jml')) })), budgets: m(o.budgets, budget), ...(o.budgetPeriods ? { budgetPeriods: Object.fromEntries(Object.entries(o.budgetPeriods).map(([ym, b]) => [ym, m(b, budget)])) } : {}), ...(o.budgetPeriodBaseline ? { budgetPeriodBaseline: m(o.budgetPeriodBaseline, budget) } : {}),
    goals: m(o.goals, g => ({ ...a(g, 'target', 'kumpul'), ...(g.rencana ? { rencana: angka(g.rencana) } : {}), history: m(g.history, h => a(h, 'jml')) })), asetTetap: m(o.asetTetap, x => ({ ...a(x, 'nilai'), ...(x.riwayat ? { riwayat: x.riwayat.map(r => ({ ...r, nilai: angka(r.nilai) })) } : {}) })), recurring: m(o.recurring, x => a(x, 'jml')), amplop: m(o.amplop, x => a(x, 'alokasi', 'terpakai')),
    ...(o.tutup ? { tutup: o.tutup.map(t => ({ ...t, masuk: angka(t.masuk), keluar: angka(t.keluar) })) } : {}), ...(o.cek ? { cek: o.cek.map(c => ({ ...c, bersih: angka(c.bersih) })) } : {}),
  }
}

const SET = {
  mulai: (o, v, kini) => { const h = budgetDay(v); return updateBudgetPeriods(o, p => ({ ...p, budgetStartDay: h, budgetCursor: h === 1 ? null : cycleForDate(kini, h), followPayday: h !== 1 })) },
  darurat: (o, v) => ({ ...o, targetDana: storeMoney(v || 0) }),
  menu: (o, v) => ({ ...o, tampilan: { ...o.tampilan, menu: v } }), urut: (o, v) => ({ ...o, tampilan: { ...o.tampilan, urut: v } }),
}
const ATUR = {
  nama: (o, v) => ({ ...o, name: rapi(v, 60) }), cek: (o, v) => ({ ...o, cek: v }), panduan: (o, v) => ({ ...o, panduan: { ...o.panduan, ...v } }), tepis: (o, v) => ({ ...o, dismissedAlerts: { ...o.dismissedAlerts, ...Object.fromEntries(v.map(k => [k, true])) } }),
  tutup: (o, v) => ({ ...o, tutup: v, ...(v[0] ? { prevPemasukan: storeMoney(v[0].masuk), prevPengeluaran: storeMoney(v[0].keluar) } : {}) }),
}

function impor(o, a, id, kini) {
  const { createWallet, provider } = a.opsi, ada = findWallet(o.dompet, a.dompet) || (createWallet && findWalletForProvider(o.dompet, provider))
  const baru = !ada && createWallet ? { ...createWallet, id, icon: IKON_DOMPET[createWallet.tipe] || 'PAY' } : null, target = ada || baru || tolak(T`Pilih dompet dulu.`), semua = baru ? [...o.dompet, baru] : o.dompet
  const baris = a.baris.map((b, i) => normalizeIncomeTransaction({ subKat: '', biaya: '0', ...b, id: id + 1 + i, dompetId: target.id, ...waktu(tanggal(b.tgl, kini)) }))
  const x = reconcileImportedStatement(o.txs, semua, baris, target.id, a.opsi), p = pairImportedInternalTransfers(x.transactions, x.wallets)
  const n = { ...o, txs: p.transactions, dompet: x.wallets }, k = a.opsi.patokan, akhir = k ? cocokkan(n, target.id, k.nilai, k.tgl, kini, id + a.baris.length + 1) : n
  return { state: akhir, info: { masuk: x.importedCount, diganti: x.replacedCount, pasangan: p.newPairCount, dompet: target.id, koreksi: roundMoney(N(findWallet(akhir.dompet, target.id).saldo) - N(findWallet(n.dompet, target.id).saldo)) } }
}

function jalankan(o, a, id, kini) {
  switch (a.type) {
    case 'tx': return transaksi(o, a.tx, id, kini)
    case 'banyak': {
      let n = o; const sekarang = new Date().getTime()
      const semua = a.tx.map((t, i) => { const x = { ...susunTx(n, t, id + i, kini, true), entryOrder: id + i, createdAt: new Date(sekarang + i).toISOString() }, e = transactionValidationError(n.dompet, x); if (e) tolak(`${x.ket || rp(N(x.jml))}: ${salah(e)}`); n = { ...n, dompet: applyTransactionToWallets(n.dompet, x) }; return x })
      return { ...n, txs: [...semua, ...o.txs] }
    }
    case 'edit': {
      const l = cari(o.txs, a.id); if (!bisaUbah(l)) tolak(T`Transaksi otomatis atau terhubung harus diubah dari fitur asalnya.`)
      const { id: _, ...x } = susunTx(o, a.tx, l.id, kini); if (!x.ket) tolak(T`Isi namanya dulu.`)
      const n = { ...l, ...x, subKat: x.tipe === l.tipe && sameId(x.katId, l.katId) ? l.subKat || '' : '', displayName: '', updatedAt: new Date().toISOString() }
      let dompet; try { dompet = replaceTransactionInWallets(o.dompet, l, n) } catch (e) { tolak(salah(e.code)) }
      return { ...o, dompet, txs: o.txs.map(t => t === l ? n : t) }
    }
    case 'nama': { const nama = rapi(a.nama) || tolak(T`Isi namanya dulu.`); cari(o.txs, a.id) || tolak(T`Transaksi ini tidak ditemukan lagi.`); return { ...o, txs: ganti(o.txs, a.id, t => ({ displayName: nama === namaTx({ ...t, displayName: '' }) ? '' : nama, updatedAt: new Date().toISOString() })) } }
    case 'hapus': return hapusTx(o, a.id)
    case 'geser': return { ...o, txs: moveTransactionWithinDate(o.txs, a.id, a.arah) }
    case 'pasangan': return { ...o, txs: a.ids.reduce((x, p) => a.cek ? confirmInternalTransferPair(x, p) : unlinkInternalTransferPair(x, p), o.txs) }
    case 'cocok': return cocokkan(o, a.id, a.nilai, a.tgl || kini, kini, id)
    case 'simpan': return SIMPAN[a.di] ? SIMPAN[a.di](o, a.item, id, { kini, ym: a.ym }) : null
    case 'buang': {
      if (a.di === 'dompet') { const d = findWallet(o.dompet, a.id) || tolak(T`Pilih dompet dulu.`), n = o.txs.filter(t => sameId(t.dompetId, d.id) || sameId(t.dompetTo, d.id)).length; if (n) tolak(T`Dompet ${d.nama} masih dipakai ${n} transaksi. Hapus atau pindahkan transaksinya dulu.`); return { ...o, dompet: o.dompet.filter(x => x !== d) } }
      if (a.di === 'kat') return ubahBudget(o, a.ym, kini, b => b.filter(x => !sameId(x.id, a.id)))
      return TEMPAT[a.di] ? { ...o, [TEMPAT[a.di]]: o[TEMPAT[a.di]].filter(x => !sameId(x.id, a.id)) } : null
    }
    case 'bagi': return ubahBudget(o, a.ym, kini, b => b.map(x => x.id in a.alokasi ? { ...x, alokasi: utama(a.alokasi[x.id], x.sub || []) } : x))
    case 'tutupAmplop': {
      const x = cari(o.amplop, a.id) || tolak(T`Amplop ini tidak ditemukan lagi.`), sisa = Math.max(roundMoney(N(x.alokasi) - N(x.terpakai)), 0), n = { ...o, amplop: o.amplop.filter(y => y !== x) }
      return sisa > 0 ? catat(n, { id, tipe: 'pengembalian_amplop', tgl: kini, ket: `Pengembalian Amplop: ${x.nama}`, jml: storeMoney(sisa), dompetId: dompetAda(o, a.dompet).id, amplopId: x.id, katId: '', locked: true, ...waktu(kini) }) : n
    }
    case 'segarAmplop': return { ...o, amplop: ganti(o.amplop, a.id, x => ({ alokasi: storeMoney(Math.max(N(x.alokasi) - N(x.terpakai), 0)), terpakai: '0' })) }
    case 'tutupGoal': return tutupGoal(o, a, id, kini)
    case 'centang': return { ...o, habits: ganti(o.habits, a.id, h => { const d = new Set(h.doneDates || []); d.has(a.tgl) ? d.delete(a.tgl) : d.add(a.tgl); return { doneDates: [...d].sort() } }) }
    case 'rutin': {
      const r = cari(o.recurring, a.id) || tolak(T`Transaksi rutin ini tidak ditemukan lagi.`), ym = kini.slice(0, 7), kunci = `${r.id}_${ym}`; if (o.processedRecurring?.[kunci]) tolak(T`${r.nama} sudah dicatat bulan ini.`)
      const akhir = new Date(+ym.slice(0, 4), +ym.slice(5), 0).getDate(), tgl = `${ym}-${String(Math.min(+r.hari || 1, akhir)).padStart(2, '0')}`
      const x = normalizeIncomeTransaction({ id, tipe: r.tipe, tgl, ket: `[Rutin] ${r.nama}`, jml: r.jml, katId: r.katId, dompetId: r.dompetId, subKat: '', ...waktu(tgl) }), e = transactionValidationError(o.dompet, x); if (e) tolak(salah(e))
      return { ...catat(o, x), processedRecurring: { ...o.processedRecurring, [kunci]: true } }
    }
    case 'impor': return impor(o, a, id, kini)
    case 'mata': { const uang = normalizeCurrency(a.ke); return { ...(a.kali ? kaliSemua(o, a.kali, MATA[uang]?.digit ?? 2) : o), currency: uang } }
    case 'set': case 'atur': { const peta = a.type === 'set' ? SET : ATUR, isi = Object.entries(a.type === 'set' ? a.set : a.nilai); return isi.length && isi.every(([k]) => k in peta) ? isi.reduce((x, [k, v]) => peta[k](x, v, kini), o) : null }
  }
  return null
}

export function lakukan(asli, a, { kini = iso(), id = Date.now() } = {}) {
  // Closing a calendar month must not advance the budget or rewrite the ledger.
  if (a.type === 'tutupBuku') {
    const { ym } = a
    if (!/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(ym) || ym > kini.slice(0, 7)) return { error: T`Periode tutup buku tidak valid.` }
    const s = keBaru(asli, {}, kini)
    const { masuk, keluar } = rekap(s.tx, ...periode(ym, 1))
    if (masuk !== a.masuk || keluar !== a.keluar) return { error: T`Catatan berubah. Periksa kembali ringkasannya.` }
    const record = { ...s.tutup.find(t => t.ym === ym), ym, masuk, keluar }
    const history = [record, ...s.tutup.filter(t => t.ym !== ym)].sort((x, y) => y.ym.localeCompare(x.ym))
    return { state: ATUR.tutup(asli, history) }
  }
  let bebas = Math.trunc(id); const terpakai = new Set([asli.txs, asli.amplop, asli.goals, asli.utang, asli.asetTetap, asli.dompet, asli.habits, asli.recurring, asli.budgets].flatMap(x => (x || []).map(y => String(y?.id))))
  while (terpakai.has(String(bebas)) || terpakai.has(String(bebas + 1))) bebas += 2
  try {
    const n = jalankan(padaKini(asli, kini), a, bebas, kini)
    if (!n) return { error: T`Perintah ini belum dikenali. Muat ulang halaman lalu coba lagi.` }
    return n.info ? n : { state: n }
  } catch (e) {
    if (e instanceof Tolak) return { error: e.message }
    throw e
  }
}
