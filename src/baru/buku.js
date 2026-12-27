// Buku kas: setiap perpindahan uang adalah satu transaksi yang bisa diterapkan (+1) atau dibalik (−1).
import { baca, bulat, desimal, dari, geser, geserBulan, iso, periode, periodeKini, persen, selisih, turun } from './uang.js'
import { T } from './bahasa.js'

const ubah = (arr, id, fn) => arr.map(x => x.id === id ? { ...x, ...fn(x) } : x)
const dompet = (s, id, n) => ({ ...s, dompet: ubah(s.dompet, id, d => ({ saldo: bulat(d.saldo + n) })) })

export const terap = (s, t, arah = 1) => {
  const n = t.jml * arah
  const G = (s, x) => ({ ...s, goals: ubah(s.goals, t.goal, g => ({ kumpul: bulat(g.kumpul + x) })) })
  const A = (s, k, x) => ({ ...s, amplop: ubah(s.amplop, t.amplop, a => ({ [k]: bulat(a[k] + x) })) })
  switch (t.tipe) {
    case 'in': case 'kembali': case 'koreksi': case 'tim': s = dompet(s, t.dompet, n); break
    case 'out': s = t.amplop ? A(s, 'pakai', n) : dompet(s, t.dompet, -n); break
    case 'pinjam': case 'tik': case 'inves': s = dompet(s, t.dompet, -n); break
    case 'tf': s = dompet(dompet(s, t.dompet, -bulat(n + (t.biaya || 0) * arah)), t.ke, n); break
    case 'nabung': s = G(dompet(s, t.dompet, -n), n); break
    case 'pakai': s = G(s, -n); break
    case 'kembaligoal': s = G(s, n); break
    case 'isi': s = A(dompet(s, t.dompet, -n), 'isi', n); break
    case 'balik': s = A(dompet(s, t.dompet, n), 'isi', -n); break
  }
  if (t.utang) s = { ...s, utang: ubah(s.utang, t.utang, u => ({ bayar: bulat(u.bayar + n) })) }
  return s
}
export const pengaruh = (t, id) => { // perubahan saldo dompet `id` akibat transaksi t
  if (t.tipe === 'tf') return bulat((t.ke === id ? t.jml : 0) - (t.dompet === id ? t.jml + (t.biaya || 0) : 0))
  if (t.dompet !== id || (t.tipe === 'out' && t.amplop) || ['pakai', 'kembaligoal', 'lain'].includes(t.tipe)) return 0
  return ['in', 'balik', 'koreksi', 'kembali', 'tim'].includes(t.tipe) ? t.jml : -t.jml
}
// Urutan dari data tersimpan (termasuk yang digeser sendiri) dipakai bila ada.
export const urut = a => [...a].sort((x, y) => y.tgl.localeCompare(x.tgl) || (x.no != null && y.no != null ? x.no - y.no : y.id - x.id))

// Kembalikan pesan bila transaksi tidak masuk akal, atau null bila boleh disimpan.
// Dipakai untuk pratinjau. Keputusan akhirnya tetap di pembukuan.js, yang memakai aturan aplikasi asli.
export const periksa = (s, t) => {
  const d = s.dompet.find(x => x.id === t.dompet), tanpaDompet = (t.tipe === 'out' && t.amplop) || t.tipe === 'pakai'
  if (!(t.jml > 0)) return T`Isi nominal lebih dari nol.`
  if (!Number.isFinite(t.jml) || t.jml > 1e13) return T`Nominal terlalu besar.`
  if (!d && !tanpaDompet) return T`Pilih dompet dulu.`
  if (t.tipe === 'tf' && (!s.dompet.some(x => x.id === t.ke) || t.ke === t.dompet)) return T`Pilih dompet tujuan yang berbeda.`
  const a = t.amplop && s.amplop.find(x => x.id === t.amplop), g = t.goal && s.goals.find(x => x.id === t.goal), u = t.utang && s.utang.find(x => x.id === t.utang)
  if ((t.tipe === 'balik' || (t.tipe === 'out' && a)) && t.jml > bulat(a.isi - a.pakai)) return T`Sisa amplop ${a.nama} tidak cukup.`
  if (t.tipe === 'pakai' && t.jml > g.kumpul) return T`Dana ${g.nama} tidak cukup.`
  if (!tanpaDompet && ['out', 'tf', 'nabung', 'inves', 'isi', 'pinjam'].includes(t.tipe) && bulat(t.jml + (t.biaya || 0)) > d.saldo) return T`Saldo ${d.nama} tidak cukup.`
  if (u && t.jml > bulat(u.jml - u.bayar)) return T`Nominal melebihi sisa tagihan.`
  return null
}

// baca() di uang.js menebak kategori dengan nomor 1 sampai 9. Di sini nomornya diterjemahkan ke kategori milik akun.
export const NAMA_KAT = { 1: 'Makan & Minum', 2: 'Transportasi', 3: 'Tagihan & Utilitas', 4: 'Kesehatan', 5: 'Belanja', 6: 'Hiburan', 7: 'Pendidikan', 8: 'Investasi', 9: 'Lainnya' }
export const katKe = (s, nama) => s.peta[nama] ?? s.peta.Lainnya ?? null
export const tebak = (s, teks, hari) => { const b = baca(teks, s.dompet, s.aktif, hari); if (b.kat == null) return b; const kat = katKe(s, NAMA_KAT[b.kat]); return { ...b, kat, ...(b.tipe === 'out' && s.kat.find(k => k.id === kat)?.nama === 'Lainnya' ? { namaKat: b.ket.trim().slice(0, 40) || 'Lainnya' } : {}) } }

export const nilaiPada = (x, tgl) => { const r = [...(x.riwayat || [])].sort((a, b) => a.tgl.localeCompare(b.tgl)); return (r.filter(y => y.tgl <= tgl).at(-1) || r[0] || x).nilai }
// Posisi di akhir hari `b`: transaksi sesudahnya dibatalkan dari yang terbaru.
export const posisiAkhir = (s, b) => urut(s.tx).filter(t => t.tgl > b).reduce((x, t) => terap(x, t, -1), { ...s, tx: s.tx.filter(t => t.tgl <= b) })
// Total yang dimiliki di akhir tiap bulan, dihitung mundur dari catatan.
export const jejakHarta = (s, n = 6, kini = iso()) => Array.from({ length: n }, (_, i) => {
  const ym = geserBulan(kini.slice(0, 7), i - n + 1), b = periode(ym, 1)[1], h = b > kini ? kini : b, x = posisiAkhir(s, h)
  const uang = bulat(jumlah(x.dompet, d => d.saldo) + jumlah(x.amplop, a => a.isi - a.pakai) + jumlah(x.goals, g => g.kumpul)), aset = jumlah(s.aset, a => nilaiPada(a, h))
  return { ym, uang, aset, v: bulat(uang + aset) }
})
// Akibat satu belanja kalau dibeli hari ini: masih cukup atau tidak, dan berapa jatah harian sesudahnya.
export const timbang = (r, jml) => {
  const sisa = bulat(r.sisa - jml), hari = Math.max(1, r.hariSisa - 1), jatah = Math.max(0, turun(sisa / hari)), biasa = Math.max(0, turun(r.sisa / hari))
  return { st: jml > r.likuid ? 'saldo' : !r.alokasi ? 'tanpa' : sisa < 0 ? 'lewat' : jatah < biasa / 2 ? 'ketat' : 'aman', sisa, hari, jatah, biasa }
}
export const jumlah = (a, f = x => x.jml) => bulat(a.reduce((n, x) => n + f(x), 0))

// Uang yang disisihkan (nabung dan investasi) tidak ikut "keluar", dan mengurangi sisa bersih. Sama dengan laporan aplikasi asli.
export const rekap = (tx, a, b) => {
  const r = tx.filter(t => t.tgl >= a && t.tgl <= b), p = k => jumlah(r.filter(t => t.tipe === k))
  const masuk = p('in'), keluar = p('out'), nabung = bulat(p('nabung') + p('inves'))
  return { tx: r, masuk, keluar, nabung, bersih: bulat(masuk - keluar - nabung) }
}
// Kategori yang dipakai sekumpulan transaksi. Yang sudah dihapus dari budget bulan ini diambil dari bulan transaksinya, supaya laporan lama tetap utuh.
export const katSemua = (s, tx) => {
  const a = [...s.kat], ada = new Set(a.map(k => k.id))
  for (const t of tx) if (t.kat != null && !ada.has(t.kat)) { const k = s.katUntuk?.(periodeKini(s.set.mulai, t.tgl)).find(k => k.id === t.kat); if (k) { ada.add(k.id); a.push({ ...k, alokasi: 0 }) } }
  return a
}
const KE_BUDGET = ['out', 'nabung', 'inves']
// `pakai` mengurangi budget, jadi tabungan ikut. `belanja` hanya yang benar-benar keluar, jadi jumlahnya cocok dengan angka Keluar.
export const perKat = (s, tx, kat = s.kat) => kat.map(k => { const m = tx.filter(t => t.kat === k.id); return { ...k, nama: T(k.nama), pakai: jumlah(m.filter(t => KE_BUDGET.includes(t.tipe))), belanja: jumlah(m.filter(t => t.tipe === 'out')) } })
export const anggaran = kat => { const alokasi = jumlah(kat, k => k.alokasi), terpakai = jumlah(kat, k => k.pakai); return { alokasi, terpakai, sisa: bulat(alokasi - terpakai), persen: porsi(terpakai, alokasi) } }
export const teratas = r => r.kat.filter(k => k.belanja > 0).sort((a, b) => b.belanja - a.belanja)
// Yang keluar tanpa kategori budget: tetap masuk laporan, tidak mengurangi jatah.
export const luarBudget = tx => tx.filter(t => KE_BUDGET.includes(t.tipe) && t.kat == null)
export const label = n => n >= 80 ? T`Sangat baik` : n >= 60 ? T`Baik` : n >= 40 ? T`Cukup` : T`Perlu perhatian`

export const ringkas = (s, kini = iso()) => {
  const ym = periodeKini(s.set.mulai, kini), [a, b] = periode(ym, s.set.mulai)
  const r = rekap(s.tx, a, b), kat = perKat(s, r.tx)
  const { alokasi, terpakai, sisa, persen: persenBudget } = anggaran(kat)
  const hariSisa = selisih(kini, b) + 1, panjang = selisih(a, b) + 1
  const pakaiHariIni = jumlah(r.tx.filter(t => KE_BUDGET.includes(t.tipe) && t.kat != null && t.tgl === kini))
  // Jatah hari ini dihitung dari sisa budget di awal hari, supaya tidak ikut mengecil tiap kali belanja.
  const jatah = Math.max(0, turun((sisa + pakaiHariIni) / hariSisa))
  const likuid = jumlah(s.dompet, d => d.saldo), amplop = jumlah(s.amplop, x => Math.max(0, x.isi - x.pakai)), goals = jumlah(s.goals, g => g.kumpul), aset = jumlah(s.aset, x => x.nilai)
  const buka = j => jumlah(s.utang.filter(u => (u.jenis === 'utang') === j), u => u.jml - u.bayar)
  const utang = buka(true), piutang = buka(false)
  const rasio = r.masuk ? r.nabung / r.masuk * 100 : 0
  const lewat = kat.filter(k => k.alokasi && k.pakai > k.alokasi)
  const disiplin = alokasi > 0 ? Math.max(0, 100 - Math.max(0, (terpakai - alokasi) / alokasi * 100)) : terpakai ? 80 : 100
  const tahan = r.keluar ? Number((likuid / r.keluar).toFixed(1)) : 0
  const tiga = [Math.min(rasio / 20 * 100, 100), disiplin, Math.min(tahan / 6 * 100, 100)], skor = Math.round((tiga[0] + tiga[1] + tiga[2]) / 3)
  const bagian = [[T`Tabungan`, T`${persen(rasio)} dari pemasukan, idealnya 20%`], [T`Disiplin budget`, lewat.length ? T`${lewat.length} kategori lewat batas` : T`Total belanja masih di dalam budget`], [T`Daya tahan`, T`${desimal(tahan)} bulan, idealnya 6 bulan`]].map(([nama, ket], i) => ({ nama, nilai: Math.round(tiga[i]), ket }))
  return { ym, a, b, ...r, kat, alokasi, terpakai, sisa, persenBudget, hariSisa, panjang, hariKe: selisih(a, kini) + 1, jatah, pakaiHariIni, aman: bulat(jatah - pakaiHariIni), likuid, amplop, goals, aset, utang, piutang, bersihTotal: bulat(likuid + amplop + goals + aset + piutang - utang), bagian, skor, tahan, lewat }
}
export const habitInfo = (s, kini = iso()) => {
  const aktif = s.habit.filter(x => x.aktif !== false), semua = aktif.length, penuh = h => semua > 0 && aktif.every(x => x.hari.includes(h))
  const runtun = f => { let n = 0, h = f(kini) ? kini : geser(kini, -1); while (f(h)) { n++; h = geser(h, -1) } return n }
  const set = new Set(s.habit.flatMap(h => h.hari)), total = jumlah(s.habit, h => h.hari.length)
  // Level dan XP dihitung seperti di aplikasi asli: 15 per centang, 10 per hari runtun terbaik satu kebiasaan.
  const terbaik = hari => { let n = 0, jalan = 0, lalu = ''; for (const h of [...new Set(hari)].sort()) { jalan = lalu && geser(lalu, 1) === h ? jalan + 1 : 1; n = Math.max(n, jalan); lalu = h } return n }
  const rekor = Math.max(0, ...s.habit.map(h => terbaik(h.hari))), xp = total * 15 + rekor * 10
  return { hariIni: aktif.filter(h => h.hari.includes(kini)).length, semua, runtun: runtun(h => set.has(h)), runtunPenuh: runtun(penuh), rekor, total, xp, level: Math.floor(xp / 120) + 1, maju: xp % 120 }
}
// Riwayat saldo dompet, dihitung mundur dari saldo sekarang.
export const riwayat = (s, id) => {
  let saldo = s.dompet.find(d => d.id === id)?.saldo ?? 0
  return urut(s.tx).filter(t => pengaruh(t, id)).map(t => { const r = { ...t, ubah: pengaruh(t, id), sesudah: saldo }; saldo = bulat(saldo - r.ubah); return r })
}
export const rutinJatuh = (s, kini = iso()) => s.rutin.filter(r => r.aktif && r.akhir !== kini.slice(0, 7) && dari(kini).getDate() >= Math.min(r.hari, new Date(+kini.slice(0, 4), +kini.slice(5, 7), 0).getDate()))
// Tagihan bulanan dari rincian budget yang punya tanggal jatuh tempo.
export const tagihanBudget = (s, kini = iso()) => {
  const akhir = new Date(+kini.slice(0, 4), +kini.slice(5, 7), 0).getDate()
  return s.kat.flatMap(k => k.sub.filter(x => x.tempo).map(x => ({ ...x, kat: k.id, namaKat: k.nama, tgl: `${kini.slice(0, 8)}${String(Math.min(x.tempo, akhir)).padStart(2, '0')}` }))).sort((a, b) => a.tgl.localeCompare(b.tgl))
}
export const terbuka = s => s.utang.filter(u => u.jml > u.bayar)
// Yang tidak punya jatuh tempo diletakkan paling akhir.
export const menurutTempo = a => [...a].sort((x, y) => (x.tempo || '9999').localeCompare(y.tempo || '9999'))

export const kabar = (s, r, k = iso()) => {
  const out = [], lagi = n => n < 0 ? T`Terlambat ${-n} hari` : n === 0 ? T`Hari ini` : T`${n} hari lagi`
  for (const u of terbuka(s)) { if (!u.tempo) continue; const n = selisih(k, u.tempo); if (n <= 14) out.push({ id: `u${u.id}${u.tempo}`, ke: 'utang', judul: u.jenis === 'utang' ? T`${u.nama} jatuh tempo` : T`${u.nama} belum kembali`, isi: [lagi(n), bulat(u.jml - u.bayar)] }) }
  for (const x of tagihanBudget(s, k)) { const n = selisih(k, x.tgl); if (!x.lunas && n <= 7 && n >= -7) out.push({ id: `t${x.ref}${k.slice(0, 7)}`, ke: 'budget', judul: T`Tagihan ${x.nama}`, isi: [lagi(n), x.alokasi] }) }
  for (const c of r.kat) if (c.alokasi && c.pakai / c.alokasi >= .85) out.push({ id: `k${c.id}${r.ym}${c.pakai > c.alokasi}`, ke: 'budget', judul: c.pakai > c.alokasi ? T`Budget ${c.nama} terlewati` : T`Budget ${c.nama} hampir habis`, isi: [T`Terpakai`, c.pakai] })
  for (const g of s.goals) if (g.tempo && !g.selesai && g.kumpul < g.target) { const n = selisih(k, g.tempo); if (n >= 0 && n <= 14) out.push({ id: `g${g.id}${g.tempo}`, ke: 'goals', judul: T`Target ${g.nama} sudah dekat`, isi: [lagi(n), bulat(g.target - g.kumpul)] }) }
  for (const a of s.amplop) if (a.isi > 0 && a.isi - a.pakai <= a.isi * .2) out.push({ id: `a${a.id}${k.slice(0, 7)}${a.isi}`, ke: 'amplop', judul: T`Amplop ${a.nama} menipis`, isi: [T`Sisa`, bulat(Math.max(0, a.isi - a.pakai))] })
  for (const x of rutinJatuh(s, k)) out.push({ id: `r${x.id}${k.slice(0, 7)}`, ke: 'setting', judul: T`${x.nama} siap dicatat`, isi: [T`Transaksi rutin`, x.jml] })
  const h = s.habit.filter(h => h.aktif !== false && !h.hari.includes(k))
  if (h.length) out.push({ id: 'h' + k, ke: 'habit', judul: T`Quest hari ini belum selesai`, isi: [T`${h.length} tersisa`] })
  return out.filter(x => !s.tepis.includes(x.id))
}
// Sisa waktu sebuah tagihan dalam kata. Tanpa tempo berarti memang tidak punya batas waktu.
export const sisaWaktu = (tempo, k = iso()) => { if (!tempo) return T`Tanpa jatuh tempo`; const n = selisih(k, tempo); return n < 0 ? T`Terlambat ${-n} hari` : n ? T`${n} hari lagi` : T`Jatuh tempo hari ini` }
export const porsi = (a, b) => b > 0 ? Math.max(0, a / b * 100) : a > 0 ? 100 : 0
