import { T } from './bahasa.js'
import { Fragment, useEffect, useRef, useState } from 'react'
import { ArrowRight, MessagesSquare, SendHorizontal } from 'lucide-react'
import { iso, misal, pecah, tgl, tglKecil } from './uang.js'
import { habitInfo, label, menurutTempo, porsi, tebak, teratas, terbuka, timbang, urut } from './buku.js'
import { Bar, Baris, Ikon, Logo, Oyen, Sheet, Tombol, rinci, useApp, useUang } from './ui.jsx'
import { Dampak } from './lembar.jsx'
import { MENU } from './App.jsx'
import { halamanDari, mingguan, pertanyaan } from './temuan.js'
import { tampak } from './data.js'
import { mulaiPanduan } from './panduan.jsx'

function jawab(q, s, r, u) {
  const t = q.toLowerCase(), b = tebak(s, q), tanya = /\?|\b(can|could|should|afford|how|what|where|why|which|enough|boleh|bisa|mampu|berapa|apa|apakah|kenapa|gimana|bagaimana|cukup|mana)\b/.test(t)
  if (b.jml > 0 && !tanya) return { teks: T`Begini yang kubaca. Sudah benar?`, tx: b }
  if (b.jml > 0 && /\b(boleh|bisa|mampu|cukup|beli|can|could|afford|buy|enough)\b/.test(t)) {
    const { sisa, hari, jatah } = timbang(r, b.jml)
    if (b.jml > r.likuid) return { teks: T`Belum bisa. Saldo semua dompetmu ${u(r.likuid)}, masih kurang ${u(b.jml - r.likuid)}.` }
    return sisa < 0 ? { teks: T`Saldonya ada, tapi budget bulan ini tinggal ${u(Math.max(0, r.sisa))}. Beli sekarang berarti lewat ${u(-sisa)}. Kalau tidak mendesak, jadikan goal dulu.`, ke: [T`Buka Goals`, 'goals'] } : { teks: T`Bisa. Setelah itu sisa budget ${u(sisa)}${r.hariSisa > 1 ? T`, jadi sekitar ${u(jatah)} per hari untuk ${hari} hari ke depan` : ''}.`, tx: null }
  }
  if (/skor|sehat|kesehatan|score|health/.test(t)) return !r.tx.length ? { teks: T`Skormu muncul setelah ada catatan bulan ini.` } : { teks: T`Skormu ${r.skor} dari 100, ${label(r.skor).toLowerCase()}. Ini rata-rata dari tiga hal:`, bar: r.bagian.map(x => [x.nama, x.nilai, `${x.nilai}/100`]), ke: [T`Lihat Laporan`, 'laporan'] }
  if (/budget|anggaran|jatah|allowance/.test(t)) return { teks: T`Terpakai ${u(r.terpakai)} dari ${u(r.alokasi)}. Sisa ${u(r.sisa)} untuk ${r.hariSisa} hari.`, bar: r.kat.filter(k => k.alokasi).sort((a, b) => b.pakai / b.alokasi - a.pakai / a.alokasi).slice(0, 4).map(k => [k.nama, k.pakai / k.alokasi * 100, T`sisa ${u(k.alokasi - k.pakai)}`]), ke: [T`Atur Budget`, 'budget'] }
  if (/utang|hutang|tagihan|cicil|paylater|tempo|debt|owe|bill|due|loan/.test(t)) { const a = menurutTempo(terbuka(s)); return { teks: a.length ? T`Utangmu ${u(r.utang)}, piutang ${u(r.piutang)}.${a[0].tempo ? T` Yang terdekat ${a[0].nama}, ${tgl(a[0].tempo)}.` : ''}` : T`Tidak ada tagihan yang belum lunas.`, bar: a.slice(0, 4).map(x => [x.nama, x.bayar / x.jml * 100, T`sisa ${u(x.jml - x.bayar)}`]), ke: [T`Buka Utang`, 'utang'] } }
  if (/goal|target|tabung|nabung|impian|liburan|saving/.test(t)) return { teks: s.goals.length ? T`Terkumpul ${u(r.goals)} di ${s.goals.length} goal.` : T`Belum ada goal. Buat satu, lalu coba geser rencana nabungnya.`, bar: s.goals.map(g => [g.nama, porsi(g.kumpul, g.target), T`kurang ${u(Math.max(0, g.target - g.kumpul))}`]), ke: [T`Buka Goals`, 'goals'] }
  if (/habit|kebiasaan|streak|quest/.test(t)) { const h = habitInfo(s); return { teks: T`Hari ini ${h.hariIni} dari ${h.semua} quest selesai. Kamu di level ${h.level}, runtun ${h.runtun} hari.`, ke: [T`Buka Habit`, 'habit'] } }
  if (/hemat|saran|tips|kurangi|cut|advice/.test(t)) { const a = r.kat.filter(k => k.grup === 'Keinginan' && k.pakai).sort((a, b) => b.pakai - a.pakai)[0]; return { teks: a ? T`Mulai dari ${a.nama}. Bulan ini sudah ${u(a.pakai)}. Memotong seperlimanya menyisakan ${u(a.pakai / 5)} yang bisa langsung masuk goal.` : T`Belum ada pengeluaran Keinginan bulan ini. Pertahankan.`, ke: [T`Atur Budget`, 'budget'] } }
  if (/boros|habis|keluar|belanja|terbesar|paling|tinjau|spen[dt]|going|most/.test(t)) { const a = teratas(r); return a.length ? { teks: T`Bulan ini keluar ${u(r.keluar)}. Paling banyak untuk ${a[0].nama}.`, bar: a.slice(0, 5).map(k => [k.nama, k.belanja / a[0].belanja * 100, u(k.belanja)]), ke: [T`Lihat Laporan`, 'laporan'] } : { teks: T`Belum ada pengeluaran bulan ini.` } }
  if (/saldo|dompet|uangku|punya|aset|balance|wallet|money|net worth/.test(t)) return { teks: T`Saldo semua dompet ${u(r.likuid)}. Ditambah amplop, goal, dan aset, dikurangi utang, kekayaan bersihmu ${u(r.bersihTotal)}.`, bar: s.dompet.map(d => [d.nama, d.saldo / (r.likuid || 1) * 100, u(d.saldo)]), ke: [T`Buka Dompet`, 'dompet'] }
  return { teks: T`Aku bisa membaca saldo, budget, pengeluaran, goal, tagihan, dan skormu. Coba tanya "boleh beli sepatu ${misal(500)}?" atau tulis "kopi ${misal(25)} gopay" untuk mencatat.` }
}

function Usul({ tx, selesai }) {
  const { s, catat, buka } = useApp(), { U } = useUang(), [ok, setOk] = useState(false), [g, setG] = useState('')
  return <div className="usul"><b>{tx.ket}<span>{tx.tipe === 'in' ? '+' : tx.tipe === 'out' ? '−' : ''}{U(tx.jml)}</span></b><small>{rinci(s, tx).sub}, {tglKecil(tx.tgl)}</small>{!ok && <Dampak t={tx} />}{g && <p className="salah">{g}</p>}{ok ? <small className="beres">{T`Sudah dicatat`}</small> : <div><Tombol onClick={() => { const e = catat(tx); e ? setG(e) : (setOk(true), selesai?.()) }}>{T`Simpan`}</Tombol><Tombol jenis="garis" onClick={() => buka('tx', { isi: tx })}>{T`Ubah dulu`}</Tombol></div>}</div>
}
const namaHal = k => MENU.flatMap(m => m[1]).find(m => m[0] === k)[1]
// Pertanyaan pasti (budget, skor, boleh beli) dihitung di perangkat. Sisanya dijawab AI. Keduanya tampil berurutan dalam satu obrolan.
let ingatan = { uid: null, isi: [] }
export function Obrolan({ tutup, awal }) {
  const { s, r, go, otak } = useApp(), { u } = useUang(), { ai, akun, sinkron } = otak, [chat, setChat] = useState(ingatan.uid === akun.uid ? ingatan.isi : []), [q, setQ] = useState(''), ujung = useRef()
  const hitung = t => setChat(c => { const isi = [...c, { di: ai.pesan.length, aku: t }, { di: ai.pesan.length, ...jawab(t, s, r, u) }].slice(-40); ingatan = { uid: akun.uid, isi }; return isi })
  const kirim = t => { t = t.trim(); if (!t || ai.sibuk) return; setQ(''); sinkron.daring ? ai.kirim(t) : hitung(t) }
  useEffect(() => { if (awal) kirim(awal) }, [])
  useEffect(() => { ujung.current?.scrollIntoView({ block: 'end' }) }, [chat, ai.pesan.length, ai.sibuk])
  const tanyaan = sinkron.daring ? pertanyaan(s, r).filter(x => !ai.pesan.some(m => m.content === x)) : [], cepat = [T`Uangku paling banyak habis di mana?`, T`Cek budget`, T`Boleh beli sepatu ${misal(500)}?`, T`Skor keuanganku`].filter(x => !chat.some(c => c.aku === x))
  const lokal = (c, i) => c.aku ? <p className="aku" key={'l' + i}>{c.aku}</p> : <div className="dia" key={'l' + i}><p>{c.teks}</p>{c.bar?.map(([n, v, t]) => <div className="brs" key={n}><span>{n}<b>{t}</b></span><Bar n={v} tipis /></div>)}{c.tx && <Usul tx={c.tx} />}{c.ke && <button type="button" className="tautan" onClick={() => go(c.ke[1])}>{c.ke[0]}<ArrowRight size={16} /></button>}</div>
  return <Sheet judul={T`Dokter Keuangan`} kelas="laci" onClose={tutup} aksi={<form className="tulis" onSubmit={e => { e.preventDefault(); kirim(q) }}><input id="chat" aria-label={T`Tulis pesan`} autoComplete="off" value={q} onChange={e => setQ(e.target.value)} placeholder={T`Tanya atau suruh catat`} /><button className="btn utama" aria-label={T`Kirim`} disabled={!q.trim() || ai.sibuk}><SendHorizontal size={20} /></button></form>}>
    <div className="obrol"><div className="sapa"><Oyen gaya="guide" /><p>{T`${<b>{T`Halo, ${s.nama}. Mau cek apa?`}</b>}Aku bisa menjawab soal uangmu dan mencatat untukmu, misalnya "makan siang ${misal(25)} pakai GoPay".`}</p></div>
      {ai.pesan.map((m, i) => <Fragment key={i}>{chat.map((c, j) => c.di === i && lokal(c, j))}{m.role !== 'system' && !m.welcome && (m.role === 'user' ? <p className="aku">{m.content}</p> : <div className="dia"><p>{ai.isi(m.content)}</p>{halamanDari(m.content).filter(k => tampak(s, k)).map(k => <button type="button" className="tautan" key={k} onClick={() => go(k)}>{T`Buka ${T(namaHal(k))}`}<ArrowRight size={16} /></button>)}</div>)}</Fragment>)}{chat.map((c, j) => c.di >= ai.pesan.length && lokal(c, j))}
      {ai.sibuk && <div className="dia pikir" role="status"><p>{T`Oyen sedang membaca catatanmu`}</p></div>}
      {!ai.sibuk && <div className="chips usulan">{tanyaan.map(x => <button type="button" className="chip" key={x} onClick={() => kirim(x)}>{x}</button>)}{cepat.slice(0, tanyaan.length ? 2 : 4).map(x => <button type="button" className="chip" key={x} onClick={() => hitung(x)}>{x}</button>)}<button type="button" className="chip" onClick={() => kirim(T`Tips hemat`)}>{T`Tips hemat`}</button></div>}<small>{sinkron.daring ? T`Jawaban bebas dibuat oleh AI. Cek lagi angka yang penting.` : T`Sedang tanpa internet, jadi jawabannya dihitung dari catatan di perangkat ini.`}</small><i ref={ujung} /></div></Sheet>
}
export function Cari({ tutup }) {
  const { s, go, buka, act } = useApp(), [q, setQ] = useState(''), [i, setI] = useState(0), t = q.toLowerCase().trim(), b = tebak(s, q)
  const aksi = [[T`Catat uang keluar`, () => buka('tx', { isi: { tipe: 'out' } })], [T`Catat uang masuk`, () => buka('tx', { isi: { tipe: 'in' } })], [T`Transfer antar dompet`, () => buka('tx', { isi: { tipe: 'tf', ke: s.dompet.find(d => d.id !== s.aktif)?.id } })], [T`Cerita beberapa belanja ke Oyen`, () => buka('cerita')], [T`Impor mutasi PDF atau CSV`, () => buka('mutasi')], [T`Catat banyak sekaligus`, () => buka('impor')], [T`Cek tiga angka bulan ini`, () => buka('cek')], [T`Ganti mata uang`, () => buka('mata')], [T`Boleh beli?`, () => buka('timbang')], [T`Kalkulator cicilan`, () => buka('cicilan')], [T`Panduan mulai`, () => { act(mulaiPanduan); go('home') }], [T`Tanya Oyen`, () => buka('obrolan')], [T`Sembunyikan atau tampilkan nominal`, () => { act({ type: 'set', set: { sembunyi: !s.set.sembunyi } }); tutup() }]]
  const halaman = MENU.flatMap(m => m[1]).filter(([k]) => tampak(s, k)).map(([k, n]) => [T`Buka ${T(n)}`, () => go(k)])
  const hasil = [...(t && !b.jml ? [[T`Tanya Oyen: ${q}`, () => buka('obrolan', { awal: q })]] : []), ...halaman, ...aksi].filter(([n]) => !t || n.toLowerCase().includes(t)), tx = t ? urut(s.tx).filter(x => (x.ket + ' ' + rinci(s, x).sub).toLowerCase().includes(t)).slice(0, 6) : []
  const urutan = t ? [...hasil.slice(b.jml ? 0 : 1), ...hasil.slice(0, b.jml ? 0 : 1)] : [...hasil.slice(halaman.length), ...hasil.slice(0, halaman.length)]
  return <Sheet judul={T`Cari atau catat`} kelas="atasan" lebar={620} onClose={tutup}><input id="cari" className="cariq" aria-label={T`Cari atau ketik transaksi`} autoFocus autoComplete="off" value={q} placeholder={T`Coba: kopi ${misal(25)} gopay`} onChange={e => { setQ(e.target.value); setI(0) }} onKeyDown={e => { const n = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (n) { e.preventDefault(); setI(v => Math.max(0, Math.min(urutan.length - 1, v + n))) } if (e.key === 'Enter' && !b.jml) urutan[i]?.[1]() }} />
    {b.jml > 0 && <Usul tx={b} selesai={tutup} />}
    {tx.length > 0 && <><h3>{T`Transaksi`}</h3>{tx.map(x => <Baris key={x.id} t={x} tanggal />)}</>}
    {!b.jml && <ul className="cek tekan">{urutan.map(([n, f], j) => <li key={n}><button type="button" className={j === i ? 'pilih' : ''} onPointerEnter={() => setI(j)} onClick={f}>{n}</button></li>)}</ul>}</Sheet>
}
// Kolom catat cepat di Home.
export function Ketik() {
  const { s, catat, buka } = useApp(), { U } = useUang(), [q, setQ] = useState(''), [g, setG] = useState(''), b = tebak(s, q), d = s.dompet.find(x => x.id === b.dompet), k = s.kat.find(x => x.id === b.kat)
  return <form className="ketik" onSubmit={e => { e.preventDefault(); if (!q.trim()) return buka('tx'); if (pecah(q).length > 1) return buka('cerita', { awal: q }); if (!b.jml) return setG(T`Tambahkan nominalnya, misalnya ${misal(25)}.`); const x = catat(b); x ? setG(x) : setQ('') }}>
    <div><input id="ketik" aria-label={T`Catat transaksi dengan kalimat`} autoComplete="off" value={q} placeholder={T`Catat: kopi ${misal(25)} gopay`} onChange={e => { setQ(e.target.value); setG('') }} /><button type="button" className="mik" aria-label={T`Cerita beberapa belanja sekaligus`} onClick={() => buka('cerita')}><MessagesSquare size={20} /></button><button className="btn utama">{q.trim() ? T`Simpan` : T`Catat`}</button></div>
    {g ? <p className="salah" role="alert">{g}</p> : q.trim() && <div className="urai"><button type="button" onClick={() => buka('tx', { isi: b })}><b>{b.jml ? (b.tipe === 'in' ? '+' : b.tipe === 'out' ? '−' : '') + U(b.jml) : T`Nominal?`}</b>{b.ket}{d && <span><Logo d={d} size={20} />{d.nama}{b.ke && T` ke ${s.dompet.find(x => x.id === b.ke).nama}`}</span>}{k && <span><Ikon n={k.ikon} size={16} />{T(k.nama)}</span>}{b.tgl !== iso() && <span>{tgl(b.tgl)}</span>}<u>{T`Ubah`}</u></button></div>}</form>
}

// Pengeluaran satu kategori: tujuh hari ini dibanding tujuh hari sebelumnya, dan transaksi penyebabnya.
export function Analisis({ tutup, id }) {
  const { s, r, go } = useApp(), { u, U, D } = useUang(), k = r.kat.find(k => k.id === id) || { nama: T`Kategori`, alokasi: 0, pakai: 0 }, m = mingguan(s, id), maks = Math.max(m.n, m.m, 1), sisa = k.alokasi - k.pakai, laju = m.n / 7 * r.hariSisa, besar = [...m.ini].sort((a, b) => b.jml - a.jml).slice(0, 4)
  const naik = m.persen > 0
  return <Sheet judul={T`Analisis ${k.nama}`} lebar={600} kelas="analisis" onClose={tutup} aksi={<><Tombol jenis="garis" onClick={() => go('transaksi', { kat: id, rentang: [m.l, m.b] })}>{T`Lihat transaksi`}</Tombol><Tombol onClick={() => go('budget')}>{T`Atur budget`}</Tombol></>}>
    <div className="sapa"><Oyen gaya={m.persen == null || !naik ? 'cheer' : 'think'} /><p><b>{m.persen == null ? T`${u(m.n)} dalam 7 hari` : naik ? T`Naik ${m.persen}% dari minggu lalu` : m.persen < 0 ? T`Turun ${-m.persen}% dari minggu lalu` : T`Sama dengan minggu lalu`}</b>{m.persen == null ? T`Minggu sebelumnya tidak ada pengeluaran di kategori ini.` : T`Selisihnya ${u(Math.abs(m.beda))}. Dihitung dari catatanmu, 7 hari terakhir dibanding 7 hari sebelumnya.`}</p></div>
    <div className="banding"><div><span>{T`7 hari sebelumnya`}</span><Bar n={m.m / maks * 100} warna="var(--ink2)" /><b>{D(m.m)}</b></div><div><span>{T`7 hari terakhir`}</span><Bar n={m.n / maks * 100} warna={naik ? 'var(--gk)' : 'var(--c3)'} /><b>{D(m.n)}</b></div></div>
    {besar.length > 0 && <><h3>{T`Penyebab terbesar`}</h3>{besar.map(t => <Baris key={t.id} t={t} tanggal />)}</>}
    {k.alokasi > 0 && <p className={'saran' + (laju > sisa ? ' awas' : '')}>{sisa < 0 ? T`Budget bulan ini sudah lewat ${U(-sisa)}. Tahan dulu kategori ini sampai periode berikutnya.` : laju > sisa ? T`Kalau lajunya tetap, budget ini kurang ${U(laju - sisa)} sebelum periode berakhir. Coba batasi ${U(turun(sisa / Math.max(1, r.hariSisa)))} per hari.` : T`Dengan laju sekarang, budget ini masih cukup sampai akhir periode. Sisanya ${U(sisa)}.`}</p>}</Sheet>
}
