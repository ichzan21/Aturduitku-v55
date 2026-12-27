// Yang ditemukan Oyen dari catatan pengguna. Semuanya dihitung di perangkat, tanpa server.
import { T } from './bahasa.js'
import { jumlah, menurutTempo, terbuka, teratas } from './buku.js'
import { bulat, dari, geser, hariKe, iso, selisih, tglKecil, uangKini } from './uang.js'

const naikTurun = (a, b) => b ? Math.round((a - b) / b * 100) : null
// Tujuh hari terakhir dibanding tujuh hari sebelumnya, per kategori.
export const mingguan = (s, id, kini = iso()) => {
  const a = geser(kini, -6), l = geser(kini, -13), z = geser(kini, -7), x = s.tx.filter(t => t.tipe === 'out' && t.kat === id)
  const ini = x.filter(t => t.tgl >= a && t.tgl <= kini), lalu = x.filter(t => t.tgl >= l && t.tgl <= z), n = jumlah(ini), m = jumlah(lalu)
  return { a, b: kini, l, z, ini, lalu, n, m, beda: bulat(n - m), persen: naikTurun(n, m) }
}
// Temuan berurutan dari yang paling mendesak. `u` memformat nominal dan ikut menyembunyikannya.
export const temuan = (s, r, h, u, kini = iso()) => {
  const out = [], tambah = (id, gaya, isi, aksi) => out.push({ id, gaya, isi, aksi })
  const kat = r.kat.filter(k => k.alokasi).sort((a, b) => b.pakai / b.alokasi - a.pakai / a.alokasi), minggu = r.kat.map(k => ({ k, ...mingguan(s, k.id, kini) })).filter(x => x.persen != null)
  if (kat[0]?.pakai > kat[0]?.alokasi) tambah('lewat', 'think', T`Budget ${kat[0].nama} sudah lewat ${u(kat[0].pakai - kat[0].alokasi)}. Mau lihat penyebabnya?`, { lembar: 'analisis', isi: { id: kat[0].id } })
  const tagih = menurutTempo(terbuka(s)).find(x => x.jenis === 'utang' && x.tempo)
  if (tagih && selisih(kini, tagih.tempo) <= 3) tambah('tagih', 'guide', T`${tagih.nama} jatuh tempo ${selisih(kini, tagih.tempo) < 0 ? T`sudah lewat` : tglKecil(tagih.tempo)}. Siapkan ${u(tagih.jml - tagih.bayar)}.`, { hal: 'utang' })
  if (r.alokasi && r.aman < 0) tambah('jatah', 'think', T`Hari ini lewat ${u(-r.aman)} dari jatah. Besok jatahnya menyesuaikan.`, { hal: 'budget' })
  const hampir = kat.find(k => k.pakai <= k.alokasi && k.pakai / k.alokasi >= .8)
  if (hampir) tambah('hampir', 'guide', T`Budget ${hampir.nama} tinggal ${u(hampir.alokasi - hampir.pakai)} untuk ${r.hariSisa} hari.`, { lembar: 'analisis', isi: { id: hampir.id } })
  const naik = minggu.filter(x => x.persen >= 20 && x.beda >= uangKini().unit * 2).sort((a, b) => b.beda - a.beda)[0], turun = minggu.filter(x => x.persen <= -20 && -x.beda >= uangKini().unit * 2).sort((a, b) => a.beda - b.beda)[0]
  if (naik) tambah('naik', 'think', T`Pengeluaran ${naik.k.nama} naik ${naik.persen}% dibanding minggu lalu. Mau lihat transaksi penyebabnya?`, { lembar: 'analisis', isi: { id: naik.k.id } })
  const capai = s.goals.find(g => g.target > 0 && !g.selesai && g.kumpul >= g.target), dekat = s.goals.filter(g => g.kumpul < g.target && g.kumpul / g.target >= .75).sort((a, b) => b.kumpul / b.target - a.kumpul / a.target)[0]
  if (capai) tambah('capai', 'cheer', T`${capai.nama} sudah tercapai. Dananya siap dipakai!`, { hal: 'goals' })
  if (turun) tambah('turun', 'cheer', T`Hebat, pengeluaran ${turun.k.nama} turun ${-turun.persen}% dibanding minggu lalu.`, { lembar: 'analisis', isi: { id: turun.k.id } })
  if (dekat) tambah('dekat', 'save', T`${dekat.nama} sudah ${Math.floor(dekat.kumpul / dekat.target * 100)}%. Kurang ${u(dekat.target - dekat.kumpul)} lagi.`, { hal: 'goals' })
  if (h.runtun >= 7) tambah('runtun', 'cheer', T`Kebiasaanmu sudah jalan ${h.runtun} hari berturut-turut. Pertahankan!`, { hal: 'habit' })
  if (r.masuk && !r.nabung) tambah('nabung', 'save', T`Bulan ini belum ada yang ditabung. Mau mulai sedikit?`, { hal: 'goals' })
  if (!out.length) { const t = teratas(r)[0]; t ? tambah('atas', 'guide', T`Paling banyak keluar untuk ${t.nama}: ${u(t.belanja)}.`, { lembar: 'analisis', isi: { id: t.id } }) : s.tx.length ? tambah('sepi', 'wave', T`Belum ada belanja yang tercatat di periode ini. Mulai dari yang terakhir kamu ingat.`, { lembar: 'tx' }) : tambah('mulai', 'wave', T`Catat transaksi pertamamu, nanti kubantu baca polanya.`, { lembar: 'tx' }) }
  return out
}
// Pertanyaan untuk Oyen yang diambil dari keadaan catatan sekarang, bukan daftar tetap.
export const pertanyaan = (s, r) => {
  const k = r.kat.filter(k => k.alokasi && k.pakai / k.alokasi >= .8).sort((a, b) => b.pakai / b.alokasi - a.pakai / a.alokasi)[0], t = menurutTempo(terbuka(s)).find(x => x.jenis === 'utang' && x.tempo), g = s.goals.find(g => g.target > 0 && g.kumpul < g.target)
  return [k && T`Kenapa budget ${T(k.nama)} cepat habis?`, t && T`Bagaimana cara aman membayar ${t.nama}?`, g && T`Kapan ${g.nama} bisa tercapai?`].filter(Boolean)
}
// Halaman yang dibahas satu jawaban, yang paling sering disebut lebih dulu.
const SEBUT = { budget: /budget|anggaran|alokasi|allowance/gi, amplop: /amplop|envelope/gi, goals: /\bgoals?\b|tabungan|savings goal/gi, utang: /utang|cicilan|tagihan|\bdebts?\b|\bbills?\b/gi, habit: /habit|kebiasaan|\bstreak/gi, laporan: /laporan|\breports?\b/gi }
export const halamanDari = teks => Object.entries(SEBUT).map(([k, x]) => [k, (teks.match(x) || []).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[0])
// Bacaan satu periode laporan dibanding periode sebelumnya.
export const bacaPeriode = (x, y, kat, lalu, u) => {
  const out = [], beda = kat.map(k => ({ k, l: lalu.find(q => q.id === k.id)?.belanja || 0 })).filter(q => q.l || q.k.belanja).map(q => ({ ...q, d: bulat(q.k.belanja - q.l) }))
  const naik = beda.filter(q => q.d > 0).sort((a, b) => b.d - a.d)[0], turun = beda.filter(q => q.d < 0).sort((a, b) => a.d - b.d)[0], keluar = x.tx.filter(t => t.tipe === 'out'), besar = [...keluar].sort((a, b) => b.jml - a.jml)[0]
  if (naik && y.keluar) out.push({ id: 'naik', nada: 'awas', judul: T`${naik.k.nama} naik ${u(naik.d)}`, isi: naik.l ? T`Dari ${u(naik.l)} menjadi ${u(naik.k.belanja)}. Ini kenaikan terbesar.` : T`Periode lalu tidak ada, sekarang ${u(naik.k.belanja)}.`, kat: naik.k.id })
  if (turun) out.push({ id: 'turun', nada: 'baik', judul: T`${turun.k.nama} turun ${u(-turun.d)}`, isi: T`Dari ${u(turun.l)} menjadi ${u(turun.k.belanja)}. Pertahankan.`, kat: turun.k.id })
  if (besar && keluar.length > 1) out.push({ id: 'besar', nada: 'info', judul: T`Pengeluaran terbesar: ${besar.ket}`, isi: T`${u(besar.jml)}, atau ${Math.round(besar.jml / x.keluar * 100)}% dari semua yang keluar.`, kat: besar.kat })
  const hari = Array(7).fill(0); for (const t of keluar) hari[dari(t.tgl).getDay()] += t.jml
  const puncak = hari.indexOf(Math.max(...hari)); if (new Set(keluar.map(t => t.tgl)).size >= 5) out.push({ id: 'hari', nada: 'info', judul: T`Paling boros di hari ${hariKe(puncak)}`, isi: T`${u(bulat(hari[puncak]))} keluar di hari itu sepanjang periode ini.` })
  if (x.masuk) { const p = Math.round(x.nabung / x.masuk * 100); out.push({ id: 'tabung', nada: p >= 20 ? 'baik' : 'awas', judul: T`${p}% pemasukan ditabung`, isi: p >= 20 ? T`Sudah di atas patokan 20%.` : T`Patokannya 20%, atau ${u(bulat(x.masuk * .2 - x.nabung))} lagi.` }) }
  return out
}
// Pencapaian yang baru saja terjadi, dibandingkan sebelum dan sesudah satu tindakan.
export const pencapaian = (a, b, ha, hb) => {
  const g = b.goals.find(g => { const l = a.goals.find(x => x.id === g.id); return l && l.kumpul < l.target && g.kumpul >= g.target })
  if (g) return { judul: T`${g.nama} tercapai!`, isi: T`Kerja kerasmu terbayar. Oyen bangga.` }
  const u = b.utang.find(u => { const l = a.utang.find(x => x.id === u.id); return l && l.bayar < l.jml && u.bayar >= u.jml })
  if (u) return { judul: T`${u.nama} lunas!`, isi: T`Satu beban hilang dari daftarmu.` }
  if (hb.level > ha.level) return { judul: T`Naik ke level ${hb.level}!`, isi: T`Kebiasaan baikmu makin kuat.` }
  if (hb.semua && hb.hariIni === hb.semua && ha.hariIni < hb.semua) return { judul: T`Semua quest beres!`, isi: T`Runtunmu sekarang ${hb.runtun} hari.` }
  return null
}
