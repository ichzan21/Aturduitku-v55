// Penerjemah data: bentuk yang tersimpan di akun (dipakai aplikasi lama) menjadi bentuk yang digambar tampilan baru.
// Hanya membaca. Semua perubahan data ada di pembukuan.js, dan yang disimpan ke server tetap bentuk aslinya.
import { displayNumber as N, sameId } from '../financeLedger.js'
import { budgetPeriodKey, budgetsForPeriod, updateBudgetPeriods } from '../budgetPeriods.js'
import { budgetDay, cycleForDate } from '../budgetCycle.js'
import { findTransactionBudget } from '../budgetRealization.js'
import { getBudgetAllocation } from '../budgetAllocation.js'
import { getBillPayment } from '../billPayment.js'
import { isDebtPayment } from '../debtPayments.js'
import { isOutstandingDebt, remainingDebtAmount } from '../financialNotifications.js'
import { canonicalExpenseCategory } from '../transactionCategory.js'
import { incomeCategoryLabel } from '../incomeCategory.js'
import { normalizeCurrency } from '../moneyFormat.js'
import { compareTransactionsNewestFirst } from '../transactionList.js'
import { WARNA } from './data.js'
import { bulat, iso } from './uang.js'

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const TGL = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/
export const tanggalSah = v => { const t = String(v || '').slice(0, 10); return TGL.test(t) ? t : '' }

// Bulan aktif dipindah ke bulan berjalan. Tidak ada yang berubah bila sudah benar, jadi objeknya tetap sama.
export const arahkan = (o, ym, kini = iso()) => {
  const h = budgetDay(o.budgetStartDay), [y, m] = ym.split('-')
  if (budgetPeriodKey(o) === ym) return o
  return updateBudgetPeriods(o, p => h === 1 ? { ...p, bulan: BULAN[m - 1], tahun: y } : { ...p, budgetCursor: ym, followPayday: ym === cycleForDate(kini, h) })
}
export const padaKini = (o, kini = iso()) => arahkan(o, cycleForDate(kini, budgetDay(o.budgetStartDay)), kini)

const IKON_LAMA = {
  makan: 'FOOD FOD CAFE 🍽️ 🍽 🍕 ☕ 🍔 🍜 🍱', mobil: 'MOVE MOV TRANSPORT 🚗 🚙', tagihan: 'BILL TX 🧾 💡 IDEA NET 🌐', sehat: 'HEAL HLT HEALTH 🏥 💊 CARE 🧴 FIT 🏋️', belanja: 'SHOP SHP SHOPPING STYL 🛍️ 🛍 👕 👗',
  hiburan: 'FUN MUS 🎮 🎵 🎬', buku: 'EDU STDY EDUCATION 🎓 📚', investasi: 'INV RP 📈', lain: 'ETC PIN 📦 📌', pesawat: 'TRP TRAVEL PLANE AIRPLANE ✈️ ✈', perisai: 'ADM 🛡️', laptop: 'WORK 💻 💼', dompet: 'PAY WL 💳 👛',
  celengan: 'BANK CASH 🏦 💰 💵', rumah: 'HOME HM 🏠', hadiah: 'GIFT 🎁', bus: '🚌', hp: 'PHN 📱', bintang: 'GOAL GL ⭐ 🎯',
}
const KE_IKON = new Map(Object.entries(IKON_LAMA).flatMap(([k, v]) => v.split(' ').map(x => [x, k])))
// Emoji pilihan pengguna yang tidak punya gambar garis tetap ditampilkan sebagai emoji.
export const ikonBaru = v => { const t = String(v || '').trim(); return KE_IKON.get(t) || (/^[A-Z][A-Z0-9_-]+$/.test(t) || !t ? 'lain' : t) }
const IKON_TULIS = { makan: 'FOOD', mobil: 'MOVE', tagihan: 'BILL', sehat: 'HEAL', belanja: 'SHOP', hiburan: 'FUN', buku: 'EDU', investasi: 'INV', lain: 'ETC', pesawat: '✈️', perisai: '🛡️', laptop: '💻', dompet: '👛', celengan: '💰', rumah: '🏠', hadiah: '🎁', bus: '🚌', hp: '📱', bintang: '⭐' }
export const ikonLama = v => IKON_TULIS[v] || v

const JENIS = { pemasukan: 'in', pengeluaran: 'out', transfer: 'tf', tabungan: 'nabung', investasi: 'inves', alokasi_amplop: 'isi', pengembalian_amplop: 'balik', penyesuaian: 'koreksi', piutang_keluar: 'pinjam', piutang_masuk: 'kembali', piutang_masuk_goal: 'kembaligoal', transfer_internal_keluar: 'tik', transfer_internal_masuk: 'tim' }
export const jenisBaru = t => t?.tipe === 'pengeluaran' && t.goalSpendId ? 'pakai' : JENIS[t?.tipe] || 'lain'
export const bisaUbah = t => Boolean(t && !t.locked && !t.goalId && !t.goalSpendId && !t.asetId && !t.amplopId && !t.billRef && !isDebtPayment(t) && !String(t.ket || '').startsWith('[Rutin]') && ['pemasukan', 'pengeluaran', 'transfer'].includes(t.tipe))
export const namaTx = t => String(t?.displayName || t?.ket || t?.tipe || 'Transaksi')

const petaId = a => { const m = new Map((a || []).map(x => [String(x.id), x.id])); return v => v === undefined || v === null || v === '' ? undefined : m.get(String(v)) }
const katBaru = b => ({
  id: b.id, nama: b.kat, ikon: ikonBaru(b.icon), grup: b.kelas === 'Investasi' ? 'Tabungan' : b.kelas === 'Keinginan' ? 'Keinginan' : 'Kebutuhan',
  alokasi: getBudgetAllocation(b).total, sub: (b.sub || []).map(x => ({ nama: x.nama, alokasi: N(x.alokasi), emoji: x.emoji, tempo: Number(x.tempo) >= 1 && Number(x.tempo) <= 31 ? Number(x.tempo) : null })),
})
const riwayatAset = (a, txs, kini) => {
  if (Array.isArray(a.riwayat) && a.riwayat.length) return a.riwayat.at(-1).nilai === N(a.nilai) ? a.riwayat : [...a.riwayat, { tgl: kini, nilai: N(a.nilai) }]
  const beli = txs.filter(t => t.tipe === 'investasi' && sameId(t.asetId, a.id) && tanggalSah(t.tgl)).sort((x, y) => String(x.tgl).localeCompare(String(y.tgl)))
  let n = N(a.nilai), out = []
  for (const t of [...beli].reverse()) { out.unshift({ tgl: tanggalSah(t.tgl), nilai: n }); n = bulat(n - N(t.jml)) }
  return out.length && n > 0 ? [{ tgl: '', nilai: n }, ...out] : out
}

export function keBaru(asli, ui = {}, kini = iso()) {
  const o = padaKini(asli, kini), txs = (o.txs || []).filter(Boolean), h = budgetDay(o.budgetStartDay), ymKini = cycleForDate(kini, h)
  const D = petaId(o.dompet), A = petaId(o.amplop), G = petaId(o.goals), U = petaId(o.utang), periodeBudget = new Map()
  const budgetUntuk = ym => { if (!periodeBudget.has(ym)) periodeBudget.set(ym, budgetsForPeriod(o, ym)); return periodeBudget.get(ym) }
  const kategori = ym => budgetUntuk(ym).map(b => ({ ...katBaru(b), dompet: D(b.dompetId) ?? null }))
  const tx = [...txs].sort(compareTransactionsNewestFirst).map((t, i) => {
    const tipe = jenisBaru(t), tgl = tanggalSah(t.tgl) || tanggalSah(t.createdAt) || '2000-01-01'
    const b = ['out', 'pakai', 'nabung', 'inves'].includes(tipe) ? findTransactionBudget(t, budgetUntuk(cycleForDate(tgl, h))) : null
    const bebas = String(t.customKat || '').trim(), delta = N(t.adjustmentDelta)
    return {
      id: t.id ?? `tanpa-${i}`, tipe, tgl, ket: namaTx(t), jml: tipe === 'koreksi' ? delta : N(t.jml), biaya: tipe === 'tf' ? N(t.biaya) : 0, no: i,
      dompet: D(t.dompetId), ke: tipe === 'tf' ? D(t.dompetTo) : undefined, kat: b ? b.id : null, sub: t.subKat || '',
      namaKat: tipe === 'in' ? incomeCategoryLabel(t) : bebas, masuk: tipe === 'in' && t.incomeCategoryAuto !== true && (bebas || t.katId !== 'Lainnya') && typeof t.katId === 'string' ? t.katId : '', amplop: A(t.amplopId) ?? (t.amplopId ? 'hilang' : undefined), goal: G(t.goalId || t.goalSpendId), utang: isDebtPayment(t) ? U(t.debtId || t.piutangId) : undefined,
      ref: t.importRef, kunci: !!t.locked, ubah: bisaUbah(t), pasangan: t.internalTransferPairId || undefined, biayaDari: t.internalTransferFeeFor || undefined,
    }
  })
  const dompet = (o.dompet || []).map((d, i) => ({ id: d.id, nama: String(d.nama || ''), tipe: d.tipe || 'Bank', no: String(d.norek || ''), saldo: N(d.saldo), warna: d.warna || WARNA[i % WARNA.length], polos: !!d.polos }))
  const mulaiRutin = id => Object.keys(o.processedRecurring || {}).filter(k => o.processedRecurring[k] && k.startsWith(`${id}_`)).map(k => k.slice(String(id).length + 1)).filter(k => /^\d{4}-\d\d$/.test(k)).sort().at(-1) || ''
  const kat = kategori(ymKini), aslinya = budgetUntuk(ymKini)
  kat.forEach((k, i) => k.sub.forEach((x, j) => { if (x.tempo) Object.assign(x, { ref: `${k.id}:${j}`, lunas: getBillPayment(txs, aslinya[i], aslinya[i].sub[j], j, ymKini, h).paid }) }))
  const peta = {}; for (const b of aslinya) { const n = canonicalExpenseCategory(b.kat); if (n && !(n in peta)) peta[n] = b.id }
  const milik = o.tampilan || {}
  return {
    v: 1, nama: String(o.name || ''), aktif: D(ui.aktif) ?? dompet[0]?.id, dompet, tx, kat, katUntuk: kategori, peta,
    amplop: (o.amplop || []).map(a => ({ id: a.id, nama: String(a.nama || ''), ikon: ikonBaru(a.icon || 'ENV'), isi: N(a.alokasi), pakai: N(a.terpakai), kat: kat.find(k => sameId(k.id, a.katId))?.id ?? null, dompet: D(a.dompetId) })),
    goals: (o.goals || []).map(g => ({ id: g.id, nama: String(g.nama || ''), ikon: ikonBaru(g.icon || '⭐'), target: N(g.target), kumpul: N(g.kumpul), tempo: tanggalSah(g.deadline), rencana: N(g.rencana), dompet: D(g.dompetId), selesai: !!g.selesai, riwayat: g.history || [] })),
    habit: (o.habits || []).map(x => ({ id: x.id, nama: String(x.nama || ''), ikon: ikonBaru(x.icon || '⭐'), hari: x.doneDates || [], target: x.target || '', aktif: x.active !== false })),
    utang: (o.utang || []).map(u => { const jml = N(u.jml); return { id: u.id, nama: String(u.nama || ''), jenis: u.tipe === 'piutangBisnis' ? 'bisnis' : u.tipe === 'piutang' ? 'piutang' : 'utang', jml, bayar: isOutstandingDebt(u) ? bulat(jml - remainingDebtAmount(u)) : jml, tempo: tanggalSah(u.tempo), penyedia: u.provider || 'Lainnya', catatan: String(u.ket || ''), tgl: tanggalSah(u.tgl), cicilan: u.cicilan || [] } }),
    aset: (o.asetTetap || []).map(a => ({ id: a.id, nama: String(a.nama || ''), nilai: N(a.nilai), ket: String(a.ket || ''), riwayat: riwayatAset(a, txs, kini) })),
    rutin: (o.recurring || []).map(x => ({ id: x.id, nama: String(x.nama || ''), tipe: x.tipe === 'pemasukan' ? 'in' : 'out', jml: N(x.jml), dompet: D(x.dompetId), kat: x.tipe === 'pemasukan' ? null : kat.find(k => sameId(k.id, x.katId))?.id ?? null, masuk: x.tipe === 'pemasukan' && typeof x.katId === 'string' ? x.katId : '', hari: Math.max(1, Math.min(31, Number(x.hari) || 1)), aktif: !!x.aktif, akhir: mulaiRutin(x.id) })),
    tutup: Array.isArray(o.tutup) ? o.tutup : [], cek: Array.isArray(o.cek) ? o.cek : [], tepis: Object.keys(o.dismissedAlerts || {}), panduan: o.panduan?.mulai && !o.panduan.tutup ? { lewat: Array.isArray(o.panduan.lewat) ? o.panduan.lewat : [] } : null,
    set: { tema: ui.tema || 'auto', sembunyi: !!ui.sembunyi, bahasa: ui.bahasa === 'en' ? 'en' : 'id', email: ui.email || '', admin: !!ui.admin, simpel: !!ui.simpel, mulai: h, darurat: N(o.targetDana), uang: normalizeCurrency(o.currency), urut: milik.urut || null, menu: milik.menu || null },
  }
}
