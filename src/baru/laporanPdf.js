// PDF bulanan. Susunannya mengikuti template AturDuitku, angkanya dari catatan pengguna.
import { bhs, T } from './bahasa.js'
import { Pdf } from './pdf.js'
import { jumlah, label, luarBudget, posisiAkhir, rekap, ringkas, teratas, urut } from './buku.js'
import { bulat, dari, desimal, geser, iso, namaBulan, periode, persen, rp, singkat, tgl } from './uang.js'

const C = { ungu: [91, 33, 182], unguTua: [63, 22, 130], unguMuda: [237, 233, 254], unguLatar: [245, 243, 255], hijau: [5, 150, 105], hijauMuda: [209, 250, 229], merah: [220, 38, 38], merahMuda: [254, 226, 226], kuning: [180, 83, 9], biru: [37, 99, 235], gelap: [17, 24, 39], abu: [107, 114, 128], garis: [229, 231, 235], abuMuda: [249, 250, 251], putih: [255, 255, 255], lila: [200, 180, 255] }
const WARNA = [[245, 158, 11], [59, 130, 246], [239, 68, 68], [16, 185, 129], [139, 92, 246], [236, 72, 153], [6, 182, 212], [107, 114, 128], [245, 101, 101]]
const TANDA = { in: '[+]', out: '[-]', tf: '[T]', nabung: '[S]', inves: '[I]', pakai: '[G]', isi: '[A]', balik: '[R]', koreksi: '[K]', pinjam: '[P]', kembali: '[P]', kembaligoal: '[P]', tik: '[T]', tim: '[T]' }
const NAMA = { tf: 'Transfer', nabung: 'Nabung goal', inves: 'Investasi', pakai: 'Pakai dana goal', isi: 'Isi amplop', balik: 'Kembali dari amplop', koreksi: 'Koreksi', pinjam: 'Dipinjamkan', kembali: 'Piutang kembali', kembaligoal: 'Piutang masuk goal', tik: 'Transfer sendiri', tim: 'Transfer sendiri', lain: 'Lainnya' }
const L = 14, LEBAR = 182, KANAN = 196, BAWAH = 283
const pct = (v, t) => persen(t ? v / t * 100 : 0)
// Puncak sumbu yang seperempatnya tetap angka bulat.
const puncak = m => { const k = 10 ** Math.floor(Math.log10(m)); return [1, 2, 4, 6, 8, 10].find(n => n * k >= m) * k }

export function dataBulanan(asli, ym) {
  const [a, b] = periode(ym, 1), kini = iso(), p = posisiAkhir({ ...asli, kat: asli.katUntuk?.(ym) || asli.kat }, b), s = { ...p, set: { ...p.set, mulai: 1 } }, r = ringkas(s, b < kini ? b : kini), masuk = new Map()
  for (const t of r.tx) if (t.tipe === 'in') { const k = t.ket.trim() || T`Tanpa nama`; masuk.set(k.toLowerCase(), { nama: masuk.get(k.toLowerCase())?.nama || k, jml: bulat((masuk.get(k.toLowerCase())?.jml || 0) + t.jml) }) }
  const harian = Array.from({ length: +b.slice(8) }, (_, i) => { const h = geser(a, i), x = rekap(r.tx, h, h); return { l: i + 1, a: x.masuk, b: x.keluar, c: x.nabung } })
  const luar = jumlah(luarBudget(r.tx).filter(t => t.tipe === 'out'))
  return { a, b, s, r, harian, masuk: [...masuk.values()].sort((x, y) => y.jml - x.jml), keluar: [...teratas(r), ...(luar ? [{ id: 'luar', nama: T`Di luar budget`, belanja: luar }] : [])].sort((x, y) => y.belanja - x.belanja) }
}

export function pdfBulanan(asli, ym, saat = new Date()) {
  const { a, b, s, r, harian, masuk, keluar } = dataBulanan(asli, ym), bulan = namaBulan(ym), dua = n => String(n).padStart(2, '0'), hariCetak = `${dua(saat.getDate())}/${dua(saat.getMonth() + 1)}/${saat.getFullYear()}`
  const p = Pdf(`AturDuitku, ${bulan}`, bhs === 'en' ? 'en' : 'id'), nilai = n => rp(n), status = r.skor >= 65 ? C.hijau : r.skor >= 45 ? C.kuning : C.merah
  let y = 0
  const baru = () => { p.halaman(); if (p.jumlah() > 1) p.isi(C.ungu).kotak(0, 0, 210, 1.8); y = 6 }
  const muat = t => { if (y + t > BAWAH) baru() }
  const judul = (t, sub) => {
    p.isi(C.ungu).kotak(L, y, 3, sub ? 8 : 6.5).huruf(true, 11, C.gelap).tulis(t, L + 5, y + 5.5, 0, LEBAR - 5); let k = y + 7
    if (sub) { p.huruf(false, 7, C.abu).tulis(sub, L + 5, y + 11, 0, LEBAR - 5); k = y + 13 }
    p.garis(C.garis, .4).lurus(L, k + 1, KANAN, k + 1); y = k + 4
  }
  const batang = (x, y, w, t, n, c) => { p.isi(C.garis).lengkung(x, y, w, t, t / 2); if (n > 0) p.isi(c).lengkung(x, y, Math.max(t, w * Math.min(100, n) / 100), t, t / 2) }
  const kartu = (x, w, t, c, latar, nama, isi, ket) => {
    p.isi(latar).garis(c, .4).lengkung(x, y, w, t, 2, 'B').isi(c).kotak(x, y, 2.5, t)
    p.huruf(true, 5.5, c).tulis(nama, x + 4.5, y + 5.5, 0, w - 6).huruf(true, 9.5, C.gelap).tulis(isi, x + 4.5, y + t / 2 + 1.5, 0, w - 6).huruf(false, 5.5, C.abu).tulis(ket, x + 4.5, y + t - 2.5, 0, w - 6)
  }
  // kolom: [judul, lebar, rata, tebal, warna(baris)]. Baris terakhir jadi total bila `total` diisi. Judul kolom diulang di tiap halaman.
  const tabel = (kolom, isi, { kepala = C.ungu, u = 8.5, pad = 3.5, total, tepi = true, latar = C.abuMuda, sel } = {}) => {
    const t = u * 1.15 / 72 * 25.4 + pad * 2, tulis = (teks, i, tebal, c, uk) => { const [, w, rata] = kolom[i], x = L + kolom.slice(0, i).reduce((n, k) => n + k[1], 0), q = i || !tepi ? 2 : 3.4; p.huruf(tebal, uk, c).tulis(teks, rata === 1 ? x + w - 2 : rata ? x + w / 2 : x + q, y + t / 2 + uk * .125, rata, w - q - 1.6); return x }
    let awal
    const atas = () => { awal = y; p.isi(kepala).kotak(L, y, LEBAR, t); kolom.forEach((k, i) => tulis(k[0], i, true, C.putih, Math.min(u, 8))); y += t }
    const tutup = () => { if (tepi) p.isi(C.ungu).kotak(L, awal, 2, y - awal); p.garis(C.garis, .3).kotak(L, awal, LEBAR, y - awal, 'S') }
    muat(t * 2 + 1); atas()
    ;[...isi, ...(total ? [total] : [])].forEach((b, n) => {
      if (y + t > BAWAH) { tutup(); baru(); atas() }
      const akhir = total && n === isi.length; if (akhir || n % 2 === 0) p.isi(akhir ? C.gelap : latar).kotak(L, y, LEBAR, t)
      b.forEach((v, i) => { const x = v === '' ? 0 : tulis(v, i, akhir || kolom[i][3], akhir ? C.putih : kolom[i][4]?.(n) || C.gelap, u); if (!akhir && x) sel?.(n, i, x, y, kolom[i][1], t) }); y += t
    }); tutup(); y += 8
  }
  const skor = (besar) => {
    const t = besar ? 28 : 16, x = besar ? 31 : 28, kb = besar ? [22, 20] : [19, 11]
    p.isi(C.unguLatar).garis(C.unguMuda, .5).lengkung(L, y, LEBAR, t, 2.5, 'B').isi(C.ungu).kotak(L, y, 3, t).isi(status).lengkung(L + 5, y + (t - kb[1]) / 2, kb[0], kb[1], 2)
    p.huruf(true, besar ? 18 : 13, C.putih).tulis(r.skor, L + 5 + kb[0] / 2, y + (besar ? 15 : 8.2), .5).huruf(false, besar ? 5.5 : 5, C.putih).tulis('/100', L + 5 + kb[0] / 2, y + (besar ? 20 : 11.7), .5)
    p.huruf(true, besar ? 15 : 10.5, C.gelap).tulis(label(r.skor), L + x, y + (besar ? 11 : 7.5)).huruf(false, besar ? 8 : 7, C.abu).tulis(T`Skor kesehatan keuangan, ${bulan}`, L + x, y + (besar ? 17 : 12.3))
    if (besar) batang(L + x, y + 21, LEBAR - x - 6, 3.5, r.skor, status); else batang(L + 108, y + 6.25, 68, 3.5, r.skor, status)
    y += t + 6
  }

  // Halaman 1: sampul, ringkasan, dompet
  baru()
  p.isi(C.ungu).kotak(0, 0, 210, 48).isi(C.unguTua).kotak(158, 0, 52, 48).garis(C.putih, .2).lurus(158, 4, 158, 44)
  p.huruf(true, 22, C.putih).tulis('AturDuitku', L, 17).huruf(false, 8.5).tulis(T`Laporan Keuangan Bulanan`, L, 24).garis(C.lila, .3).lurus(L, 27, 154, 27)
  p.huruf(true, 9.5).tulis(s.nama || T`Pengguna`, L, 33, 0, 138).huruf(false, 7.5, [221, 212, 245]).tulis(T`Periode: ${bulan}`, L, 39).tulis(T`Dibuat: ${`${hariCetak} ${dua(saat.getHours())}:${dua(saat.getMinutes())}`}`, L, 44.5)
  p.huruf(true, 7.5, C.putih).tulis(T`LAPORAN BULANAN`, 184, 14, .5).garis(C.lila, .2).lurus(162, 17, 206, 17).huruf(false, 8).tulis(bulan, 184, 24, .5).huruf(false, 6.5).tulis(hariCetak, 184, 30, .5)
  y = 52
  judul(T`Ringkasan Keuangan`, T`Periode: ${bulan}, ${r.tx.length} transaksi`)
  const lb = (LEBAR - 9) / 4, untung = r.bersih >= 0
  kartu(L, lb, 24, C.ungu, C.unguMuda, T`TOTAL SALDO`, nilai(r.likuid), T`${s.dompet.length} dompet`)
  kartu(L + lb + 3, lb, 24, C.hijau, C.hijauMuda, T`PEMASUKAN`, nilai(r.masuk), T`${r.tx.filter(t => t.tipe === 'in').length} kali masuk`)
  kartu(L + (lb + 3) * 2, lb, 24, C.merah, C.merahMuda, T`PENGELUARAN`, nilai(r.keluar), r.masuk ? T`${pct(r.keluar, r.masuk)} dari pemasukan` : T`belum ada pemasukan`)
  kartu(L + (lb + 3) * 3, lb, 24, untung ? C.hijau : C.merah, untung ? C.hijauMuda : C.merahMuda, T`ARUS KAS BERSIH`, nilai(r.bersih), !r.masuk && !r.keluar ? T`belum ada pergerakan` : untung ? T`Surplus` : T`Defisit`)
  y += 30; skor(false)
  judul(T`Detail Dompet`, T`Saldo per akun pada ${tgl(b < iso() ? b : iso(), true)}`)
  tabel([[T`Akun`, 68, 0], [T`Tipe`, 32, .5], [T`Saldo`, 55, 1, true, n => s.dompet[n].saldo < 0 ? C.merah : C.hijau], [T`Porsi`, 27, .5]], s.dompet.map(d => [d.nama, T(d.tipe), nilai(d.saldo), pct(d.saldo, r.likuid)]), { total: [T`TOTAL`, '', nilai(r.likuid), r.likuid ? '100%' : ''] })

  // Halaman 2: riwayat
  baru(); const tx = urut(r.tx), warnaTx = n => ({ in: C.hijau, out: C.merah })[tx[n].tipe] || C.ungu
  judul(T`Riwayat Transaksi`, T`${bulan}, ${tx.length} transaksi`)
  if (tx.length) {
    const nama = (di, id) => s[di].find(x => x.id === id)?.nama
    tabel([[T`Tgl`, 19, 0, false, () => C.abu], ['', 9, .5, true, warnaTx], [T`Keterangan`, 47, 0], [T`Kategori`, 29, 0], [T`Dompet`, 24, 0], [T`Debit`, 27, 1, true, warnaTx], [T`Kredit`, 27, 1, true, warnaTx]], tx.map(t => {
      const kredit = ['in', 'balik', 'kembali', 'kembaligoal', 'tim'].includes(t.tipe) || t.tipe === 'koreksi' && t.jml > 0, n = nilai(Math.abs(t.jml))
      return [`${t.tgl.slice(8)}/${t.tgl.slice(5, 7)}/${t.tgl.slice(2, 4)}`, TANDA[t.tipe] || '[?]', t.ket || T`Tanpa nama`, t.tipe === 'out' ? T(t.namaKat || nama('kat', t.kat) || 'Di luar budget') : t.tipe === 'in' ? T(t.namaKat || 'Pemasukan') : T(NAMA[t.tipe] || 'Lainnya'), t.tipe === 'out' && t.amplop ? nama('amplop', t.amplop) || T`Amplop` : nama('dompet', t.dompet) || T`Dompet terhapus`, kredit ? '' : n, kredit ? n : '']
    }), { kepala: C.gelap, u: 7.5, pad: 2.6, total: ['', '', T`TOTAL PERIODE`, '', '', nilai(r.keluar), nilai(r.masuk)] })
    y -= 4; if (tx.some(t => !['in', 'out'].includes(t.tipe))) { muat(6); p.huruf(false, 6.5, C.abu).tulis(T`Total hanya menghitung [+] masuk dan [-] keluar. Transfer, goal, amplop, dan koreksi hanya memindahkan uang.`, L, y + 1, 0, LEBAR) }
  } else p.huruf(false, 8.5, C.abu).tulis(T`Belum ada transaksi pada periode ini`, L, y + 8)

  // Halaman 3: sumber, distribusi, arus harian
  baru()
  const urutan = (a, total, latar, c, warna) => { const w = LEBAR - 84; a.forEach((x, i) => { p.isi(latar).lengkung(L, y, 9, 5.2, 1).huruf(true, 6, c).tulis('#' + (i + 1), L + 4.5, y + 3.4, .5).huruf(false, 7.5, C.gelap).tulis(x.nama, L + 11, y + 3.6, 0, 37); batang(L + 50, y, w, 5.2, x.n / total * 100, warna(x, i)); p.huruf(true, 6.5, C.abu).tulis(`${singkat(x.n)} (${pct(x.n, total)})`, KANAN, y + 3.5, 1, 31); y += 8.4 }); y += 8 }
  const kosong = t => { p.huruf(false, 8.5, C.abu).tulis(t, L, y + 8); y += 16 }
  judul(T`Sumber Pemasukan`, T`${masuk.length} sumber pada periode ini`)
  masuk.length ? urutan(masuk.slice(0, 10).map(x => ({ nama: x.nama, n: x.jml })), r.masuk, C.hijauMuda, C.hijau, (_, i) => WARNA[i % 9]) : kosong(T`Belum ada pemasukan pada periode ini`)
  muat(30 + Math.min(8, keluar.length) * 8.4)
  judul(T`Distribusi Pengeluaran`, keluar.length > 8 ? T`8 kategori terbesar dari ${keluar.length}` : T`${keluar.length} kategori pada periode ini`)
  keluar.length ? urutan(keluar.slice(0, 8).map(x => ({ nama: x.nama, n: x.belanja, k: x.id === 'luar' ? 8 : s.kat.findIndex(k => k.id === x.id) })), r.keluar, C.unguLatar, C.ungu, x => WARNA[x.k % 9]) : kosong(T`Belum ada pengeluaran pada periode ini`)
  muat(76); judul(T`Arus Kas Harian`, T`Pemasukan dan pengeluaran setiap tanggal`)
  const maks = Math.max(...harian.flatMap(d => [d.a, d.b, d.c]))
  if (maks > 0) {
    const atas = puncak(maks), t = 38, x0 = L + 18, w = LEBAR - 18, k = w / harian.length, g = Math.min(1.5, k * .27), y0 = y + 8 + t
    ;[[T`Masuk`, C.hijau, 0], [T`Keluar`, C.merah, 33], [T`Ditabung`, C.ungu, 68]].forEach(([n, c, x]) => p.isi(c).kotak(L + x, y + 1, 6, 3).huruf(false, 6.5, C.gelap).tulis(n, L + x + 8, y + 3.4))
    p.garis(C.garis, .25); for (const q of [.25, .5, .75, 1]) p.lurus(x0, y0 - t * q, KANAN, y0 - t * q).huruf(false, 5.5, C.abu).tulis(singkat(atas * q), x0 - 2, y0 - t * q + .7, 1, 16)
    p.garis(C.abu, .3).lurus(x0, y0, KANAN, y0)
    harian.forEach((d, i) => { const x = x0 + i * k + (k - g * 3) / 2; [[d.a, C.hijau], [d.b, C.merah], [d.c, C.ungu]].forEach(([n, c], j) => n > 0 && p.isi(c).kotak(x + j * g, y0 - Math.max(.4, n / atas * t), g * .88, Math.max(.4, n / atas * t))); if (i % 5 === 0) p.huruf(true, 5.5, C.gelap).tulis(d.l, x0 + (i + .5) * k, y0 + 5, .5) })
    y = y0 + 12
  } else kosong(T`Belum ada pergerakan pada periode ini`)

  // Halaman 4: anggaran dan kesehatan
  baru(); judul(T`Performa Anggaran`, T`Realisasi dibanding alokasi tiap kategori`)
  const ang = r.kat.filter(k => k.alokasi || k.pakai).map(k => ({ ...k, n: k.alokasi ? k.pakai / k.alokasi * 100 : 101 })), wa = n => ang[n].n > 100 ? C.merah : ang[n].n > 80 ? C.kuning : C.hijau
  if (ang.length) tabel([[T`Kategori`, 44, 0], [T`Alokasi`, 31, 1], [T`Realisasi`, 31, 1], [T`Sisa`, 31, 1, false, n => ang[n].pakai > ang[n].alokasi ? C.merah : C.hijau], ['%', 19, .5, true, wa], [T`Status`, 26, .5, true, wa]], ang.map(k => [k.nama, nilai(k.alokasi), nilai(k.pakai), nilai(k.alokasi - k.pakai), k.alokasi ? Math.round(k.n) + '%' : '-', k.n > 100 ? T`LEWAT` : k.n > 80 ? T`HAMPIR` : T`AMAN`]), { kepala: C.gelap, u: 8, sel: (n, i, x, y, w, t) => { if (i === 4) p.isi(C.garis).kotak(x + 1, y + t - 2.6, w - 2, 1.2).isi(wa(n)).kotak(x + 1, y + t - 2.6, (w - 2) * Math.min(100, ang[n].n) / 100, 1.2) } })
  else kosong(T`Budget belum diatur`)
  muat(138); judul(T`Kesehatan Keuangan`, T`Indikator utama, ${bulan}`); skor(true)
  const rasio = r.masuk ? r.nabung / r.masuk * 100 : 0, pakai = r.persenBudget
  const ukur = [[T`Rasio tabungan`, persen(rasio), T`idealnya 20% ke atas`, rasio >= 20], [T`Pemakaian budget`, r.alokasi ? persen(pakai) : '-', T`idealnya sampai 85%`, r.alokasi > 0 && pakai <= 85], [T`Arus kas bersih`, nilai(r.bersih), T`idealnya tidak minus`, untung], [T`Daya tahan`, T`${desimal(r.tahan)} bulan`, T`idealnya 6 bulan`, r.tahan >= 6]]
  ukur.forEach(([n, v, i, ok], j) => kartu(L + j * (lb + 3), lb, 20, ok ? C.hijau : C.merah, ok ? C.hijauMuda : C.merahMuda, n, v, i)); y += 26
  const baik = [rasio >= 20, r.alokasi > 0 && !r.lewat.length, untung, r.tahan >= 6], poin = [r.bagian[0].nilai, r.bagian[1].nilai, null, r.bagian[2].nilai]
  tabel([[T`Indikator`, 52, 0], [T`Nilai`, 40, 1, true, () => C.ungu], [T`Patokan`, 32, .5], [T`Status`, 32, .5, true, n => baik[n] ? C.hijau : C.merah], [T`Skor`, 26, .5, true]], [[T`Rasio tabungan`, persen(rasio), '20%'], [T`Disiplin budget`, r.alokasi ? T`${r.lewat.length} kategori lewat` : '-', T`0 kategori`], [T`Arus kas bersih`, nilai(r.bersih), T`tidak minus`], [T`Daya tahan`, T`${desimal(r.tahan)} bulan`, T`6 bulan`]].map((x, i) => [...x, baik[i] ? T`BAIK` : T`KURANG`, poin[i] == null ? '-' : poin[i] + '/100']), { u: 8.5, pad: 3.2, latar: C.unguLatar, total: [T`RATA-RATA SKOR`, '', '', label(r.skor), r.skor + '/100'] })

  // Halaman 5: goals, amplop, aset, utang
  if (s.goals.length || s.amplop.length || s.aset.length || s.utang.length) {
    baru(); judul(T`Goals & Kekayaan`, T`Goals, amplop, aset, dan utang`)
    p.isi(C.unguLatar).lengkung(L, y, LEBAR, 19, 2).isi(C.ungu).kotak(L, y, 3, 19).huruf(true, 6, C.abu).tulis(T`KEKAYAAN BERSIH`, L + 6, y + 6).huruf(true, 15, C.ungu).tulis(nilai(r.bersihTotal), L + 6, y + 14); y += 25
    const rinci = (t, kolom, isi) => { if (!isi.length) return; muat(32); judul(t); tabel(kolom, isi, { u: 7.5, pad: 3, tepi: false }); y -= 1 }
    const tanggal = t => { const d = dari(t); return `${dua(d.getDate())}/${dua(d.getMonth() + 1)}/${d.getFullYear()}` }
    rinci(T`Goals`, [[T`Goal`, 50, 0], [T`Target`, 38, 1], [T`Terkumpul`, 38, 1], [T`Progres`, 26, .5], [T`Tenggat`, 30, .5]], s.goals.map(g => [g.nama, nilai(g.target), nilai(g.kumpul), pct(g.kumpul, g.target), g.tempo ? tanggal(g.tempo) : '-']))
    rinci(T`Amplop`, [[T`Amplop`, 45, 0], [T`Kategori`, 42, 0], [T`Terisi`, 32, 1], [T`Terpakai`, 31, 1], [T`Sisa`, 32, 1]], s.amplop.map(x => [x.nama, T(s.kat.find(k => k.id === x.kat)?.nama || 'Lainnya'), nilai(x.isi), nilai(x.pakai), nilai(x.isi - x.pakai)]))
    rinci(T`Aset`, [[T`Aset`, 110, 0], [T`Perkiraan nilai`, 72, 1]], s.aset.map(x => [x.nama, nilai(x.nilai)]))
    rinci(T`Utang & Piutang`, [[T`Nama`, 50, 0], [T`Jenis`, 28, 0], [T`Jumlah`, 38, 1], [T`Sisa`, 38, 1], [T`Status`, 28, .5]], s.utang.map(x => [x.nama, T({ utang: 'Utang', piutang: 'Piutang', bisnis: 'Bisnis' }[x.jenis]), nilai(x.jml), nilai(x.jml - x.bayar), x.bayar >= x.jml ? T`Lunas` : T`Belum lunas`]))
  }
  for (let i = 0; i < p.jumlah(); i++) p.ke(i).isi(C.abuMuda).kotak(0, 289, 210, 8).garis(C.garis, .3).lurus(0, 289, 210, 289).huruf(true, 6.5, C.ungu).tulis('AturDuitku', L, 294.2).huruf(false, 6, C.abu).tulis(T`Laporan Keuangan Personal`, L + 21, 294.2).tulis(bulan, 105, 294.2, .5).tulis(T`Hal ${i + 1} dari ${p.jumlah()}`, KANAN, 294.2, 1)
  return { nama: `AturDuitku_${bhs === 'en' ? 'Monthly' : 'Bulanan'}_${bulan.replace(/\s+/g, '_')}.pdf`, byte: p.berkas() }
}
