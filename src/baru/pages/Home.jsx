import { T } from '../bahasa.js'
import { Fragment, useMemo, useState } from 'react'
import { ArrowRight, ArrowUpDown, Eye, EyeOff, Plus, Scale, Wallet } from 'lucide-react'
import { Panggung } from '../App.jsx'
import { Bar, Baris, ArrowDownLeft, ArrowLeftRight, ArrowUpRight, ChevronRight, Kosong, Laci, Oyen, Skor, Tombol, Uang, useApp, useUang } from '../ui.jsx'
import { Garis, Jejak, Percik } from '../grafik.jsx'
import { Tumpukan } from '../kartu.jsx'
import { Pasang } from '../akun.jsx'
import { Ketik } from '../oyen.jsx'
import { temuan } from '../temuan.js'
import { langkahPanduan } from '../panduan.js'
import { Panduan } from '../panduan.jsx'
import { geser, geserBulan, iso, namaBulan, periode, selisih, tgl } from '../uang.js'
import { jejakHarta, jumlah, menurutTempo, rekap, sisaWaktu, terbuka, urut } from '../buku.js'
import { tampak, urutHome } from '../data.js'

export function DompetKulit({ gaya }) {
  const { s, r, act, buka } = useApp(), { h } = useUang(), d = s.dompet.find(d => d.id === s.aktif) || s.dompet[0]
  return <div className="kulit" style={{ '--n': Math.min(4, s.dompet.length) }}><Oyen gaya={gaya} key={gaya} />
    <Tumpukan jarak={50} maks={4} onDepan={d => buka('riwayat', { id: d.id })} />{!d && <button type="button" className="kosongkulit" onClick={() => buka('dompet')}>{T`Tambah dompet pertamamu`}</button>}
    <div className="saku"><svg viewBox="0 0 420 210" preserveAspectRatio="none" aria-hidden><path d="M0 26Q0 0 26 0H128Q142 0 150 11L156 19Q163 28 176 28H244Q257 28 264 19L270 11Q278 0 292 0H394Q420 0 420 26V182Q420 210 392 210H28Q0 210 0 182Z" /><path className="jahit" vectorEffect="non-scaling-stroke" d="M10 30Q10 10 30 10H124Q134 10 141 19L148 27Q158 38 174 38H246Q262 38 272 27L279 19Q286 10 296 10H390Q410 10 410 30V180Q410 200 390 200H30Q10 200 10 180Z" /></svg>
      <div><p>{T`Semua dompet `}<button type="button" aria-label={h ? T`Tampilkan nominal` : T`Sembunyikan nominal`} onClick={() => act({ type: 'set', set: { sembunyi: !h } })}>{h ? <EyeOff size={18} /> : <Eye size={18} />}</button></p><strong><Uang n={r.likuid} gema /></strong>
        <div><button type="button" onClick={() => buka('tx', { isi: { tipe: 'in', dompet: d?.id } })}><ArrowDownLeft size={18} />{T`Masuk`}</button><button type="button" className="utama" onClick={() => buka('tx', { isi: { tipe: 'out', dompet: d?.id } })}><ArrowUpRight size={18} />{T`Keluar`}</button><button type="button" onClick={() => buka('tx', { isi: { tipe: 'tf', dompet: d?.id, ke: s.dompet.find(x => x.id !== d?.id)?.id } })}><ArrowLeftRight size={18} />{T`Transfer`}</button></div></div></div>
  </div>
}

// Kata Oyen di Home: satu temuan, dengan langkah berikutnya.
function Temuan({ a, i, setI }) {
  const { go, buka } = useApp(), x = a[i]
  return <div className="gelembung"><b>{x.judul ? x.judul : ['mulai', 'sepi'].includes(x.id) ? T`Halo! Aku Oyen.` : T`Oyen menemukan sesuatu!`}</b><p key={x.id}>{x.isi}</p><div><button type="button" onClick={() => x.aksi.hal ? go(x.aksi.hal) : buka(x.aksi.lembar, x.aksi.isi)}>{x.tombol ? x.tombol : x.aksi.lembar === 'analisis' ? T`Lihat analisis` : x.aksi.lembar ? T`Catat sekarang` : T`Buka`}<ArrowRight size={16} aria-hidden /></button><button type="button" className="lagi" onClick={() => buka('obrolan')}>{T`Tanya Oyen`}</button>{a.length > 1 && <button type="button" className="bulat" aria-label={T`Temuan berikutnya, ${i + 1} dari ${a.length}`} onClick={() => setI((i + 1) % a.length)}><ChevronRight size={18} /></button>}</div></div>
}

export default function Home() {
  const { s, r, h, go, buka } = useApp(), { u, U, D } = useUang(), kini = iso(), jam = new Date().getHours()
  const hari = useMemo(() => Array.from({ length: r.panjang }, (_, i) => geser(r.a, i)), [r.a, r.panjang]), nilai = useMemo(() => { const n = {}; for (const t of r.tx) if (t.tipe === 'out') n[t.tgl] = (n[t.tgl] || 0) + t.jml; return n }, [r.tx])
  const [ym, setYm] = useState(r.ym), rk = useMemo(() => { const [a, b] = periode(ym, s.set.mulai), x = rekap(s.tx, a, b); let m = 0, k = 0; return { ...x, data: Array.from({ length: selisih(a, b) + 1 }, (_, i) => { const d = geser(a, i); if (d > kini) return { x: d, a: null, b: null }; for (const t of x.tx) if (t.tgl === d) { if (t.tipe === 'in') m += t.jml; if (t.tipe === 'out') k += t.jml } return { x: d, a: m, b: k } }) } }, [ym, s.tx, s.set.mulai])
  const tempat = [['dompet', T`Di dompet`, r.likuid, '--c1'], ['amplop', T`Di amplop`, r.amplop, '--c2'], ['goals', T`Di goals`, r.goals, '--c3']].filter(x => x[0] === 'dompet' || tampak(s, x[0])), sudahCek = (s.cek || []).some(c => c.ym === kini.slice(0, 7)), total = jumlah(tempat, t => t[2]) || 1
  const tagih = menurutTempo(terbuka(s)).slice(0, 3), awas = r.kat.filter(k => k.alokasi).sort((a, b) => b.pakai / b.alokasi - a.pakai / a.alokasi).slice(0, 4)
  const pd = useMemo(() => langkahPanduan(s), [s]), semuaKata = temuan(s, r, h, u), kata = pd?.kini ? [{ ...pd.kini, id: 'pd-' + pd.kini.k, gaya: 'guide', isi: pd.kini.ket }, ...semuaKata.filter(x => x.id !== 'mulai')] : semuaKata, [ke, setKe] = useState(0), ik = Math.min(ke, kata.length - 1), harta = useMemo(() => jejakHarta(s, 6), [s]), sejak = harta.at(-1).v - harta.at(-2).v, pakai = r.persenBudget, lebih = Math.max(r.masuk, r.keluar, 1)
  const bagian = {
    angka: <div className="angka3"><button type="button" className={'f-' + (r.bersih < 0 ? 'coral' : 'mint')} onClick={() => go('laporan')}><span>{T`Arus kas`}</span><b>{D(r.bersih)}</b><span className="arah2" aria-hidden><i style={{ width: r.masuk / lebih * 100 + '%' }} /><i style={{ width: r.keluar / lebih * 100 + '%' }} /></span><small>{T`masuk ${u(r.masuk)}, keluar ${u(r.keluar)}${r.nabung > 0 ? T`, ditabung ${u(r.nabung)}` : ''}`}</small></button>
      <button type="button" className={'f-' + (r.sisa < 0 ? 'coral' : 'pink')} onClick={() => go('budget')}><span>{r.sisa < 0 ? T`Lewat budget` : T`Sisa budget`}</span><b>{D(Math.abs(r.sisa))}</b><span className="arah2 satu" aria-hidden><i style={{ width: Math.min(100, pakai) + '%' }} /></span><small>{T`terpakai ${Math.round(pakai)}%, ${r.hariSisa} hari lagi`}</small></button>
      <button type="button" className="f-lilac" onClick={() => go('aset')}><span>{T`Kekayaan bersih`}</span><b>{D(r.bersihTotal)}</b><Percik data={harta.map(x => x.v)} /><small>{sejak >= 0 ? T`naik ${u(sejak)} bulan ini` : T`turun ${u(-sejak)} bulan ini`}</small></button>
        <button type="button" className="cekbtn" onClick={() => buka('cek')}><Oyen gaya={sudahCek ? 'cheer' : 'guide'} /><span><b>{sudahCek ? T`Sudah dicek bulan ini` : T`Cek tiga angka`}</b><small>{sudahCek ? T`Lihat lagi` : T`Sekali sebulan, satu menit`}</small></span></button></div>,
    tempat: tempat.length > 1 && <Laci className="penuh" warna="lilac" aksi={<button type="button" className="tautan" onClick={() => go('aset')}>{T`Buka Aset`}<ArrowRight size={16} /></button>} judul={<>{T`Uangmu ada di mana`}</>}>
        <div className="pita">{tempat.filter(t => t[2] > 0).map(([k, n, v, c]) => <button type="button" tabIndex={-1} aria-hidden key={k} style={{ flexGrow: Math.max(v / total, .001), '--c': `var(${c})` }} onClick={() => go(k)} />)}</div><div className="pitak">{tempat.map(([k, n, v, c]) => <button type="button" key={k} style={{ '--c': `var(${c})` }} onClick={() => go(k)}><i />{n}<b>{u(v)}</b><small>{Math.round(v / total * 100)}%</small></button>)}</div></Laci>,
    arus: <Laci className="lega" warna="sky" aksi={<select id="bulan" aria-label={T`Bulan arus kas`} value={ym} onChange={e => setYm(e.target.value)}>{Array.from({ length: 6 }, (_, i) => geserBulan(r.ym, -i)).map(m => <option key={m} value={m}>{namaBulan(m)}</option>)}</select>} judul={<>{T`Arus kas`}</>}>
        <div className="kunci2"><span><i className="gm" />{T`Masuk${<b>{U(rk.masuk)}</b>}`}</span><span><i className="gk" />{T`Keluar${<b>{U(rk.keluar)}</b>}`}</span>{rk.nabung > 0 && <span>{T`Ditabung${<b>{U(rk.nabung)}</b>}`}</span>}<span>{T`Selisih${<b>{U(rk.bersih)}</b>}`}</span></div><Garis data={rk.data} nama={[T`Masuk`, T`Keluar`]} /></Laci>,
    terbaru: <Laci className="sedang" aksi={<button type="button" className="tautan" onClick={() => go('transaksi')}>{T`Lihat semua`}<ArrowRight size={16} /></button>} warna="sky" judul={<>{T`Terbaru`}</>}>{urut(s.tx).slice(0, 5).map(t => <Baris key={t.id} t={t} tanggal />)}{!s.tx.length && <Kosong kecil judul={T`Belum ada transaksi`} gaya="wave">{T`Ketik satu di kolom atas.`}</Kosong>}</Laci>,
    budget: <Laci aksi={<button type="button" className="tautan" onClick={() => go('budget')}>{T`Atur`}</button>} warna="pink" judul={<>{T`Budget terpakai`}</>}>{awas.map(k => <button type="button" className="brs" key={k.id} onClick={() => go('budget')}><span>{k.nama}<b>{Math.round(k.pakai / k.alokasi * 100)}%</b></span><Bar tipis n={k.pakai / k.alokasi * 100} warna={k.pakai > k.alokasi ? 'var(--merah)' : k.pakai / k.alokasi >= .8 ? 'var(--c2)' : undefined} /></button>)}{!awas.length && <Kosong kecil judul={T`Budget belum diatur`}>{T`Atur budget dulu supaya jatahnya bisa dipantau.`}</Kosong>}</Laci>,
    tagihan: tampak(s, 'utang') && <Laci warna="coral" aksi={<button type="button" className="tautan" onClick={() => go('utang')}>{T`Bayar`}</button>} judul={<>{T`Tagihan terdekat`}</>}><ul className="cek">{tagih.map(x => <li key={x.id}><span><b>{x.nama}</b><small>{sisaWaktu(x.tempo, kini)}{x.jenis !== 'utang' && T`, uang masuk`}</small></span><b>{u(x.jml - x.bayar)}</b></li>)}</ul>{!tagih.length && <Kosong kecil judul={T`Tidak ada tagihan`} gaya="cheer">{T`Napas dulu, semua sudah beres.`}</Kosong>}</Laci>,
    skor: <Laci warna="mint" aksi={tampak(s, 'habit') && <button type="button" className="tautan" onClick={() => go('habit')}>{T`Quest ${h.hariIni}/${h.semua}`}</button>} judul={<>{T`Skor keuangan`}</>}><Skor /></Laci>,
  }
  return <><Panggung><div className="depan"><div className="kiri">
    <p className="salam">{s.nama ? T`Selamat ${T(jam < 11 ? 'pagi' : jam < 15 ? 'siang' : jam < 18 ? 'sore' : 'malam')}, ${s.nama}` : T`Selamat ${T(jam < 11 ? 'pagi' : jam < 15 ? 'siang' : jam < 18 ? 'sore' : 'malam')}`}</p>
    <h1>{!r.alokasi ? T`Belanja hari ini` : r.aman < 0 ? T`Hari ini lewat jatah` : T`Hari ini aman belanja`}<strong><Uang n={r.alokasi ? Math.abs(r.aman) : r.pakaiHariIni} /></strong></h1>
    <p className="sub">{r.alokasi ? <>{T`Jatah hari ini ${U(r.jatah)}${r.pakaiHariIni > 0 && <>{T`, sudah terpakai ${u(r.pakaiHariIni)}`}</>}. Sisa budget ${u(r.sisa)} untuk ${r.hariSisa} hari.`}</> : <>{T`Atur budget dulu supaya jatah harianmu bisa dihitung. `}<button type="button" className="tautan" onClick={() => go('budget')}>{T`Atur budget`}</button></>}</p>
    {(!s.tx.length || !s.dompet.length) && <div className="mulai-catat">
      <Tombol onClick={() => buka('dompet')} jenis={s.dompet.length ? 'tipis' : 'utama'}><Wallet size={18} />{T`Tambah dompet`}</Tombol>
      {!!s.dompet.length && <Tombol onClick={() => buka('tx')}><Plus size={18} />{T`Tambah transaksi`}</Tombol>}
    </div>}
    <Ketik />
    <button type="button" className="chip bolehbtn" onClick={() => buka('timbang')}><Scale size={17} aria-hidden />{T`Mau beli sesuatu? Cek dulu`}</button>
    <Jejak hari={hari} nilai={nilai} kini={kini} onPilih={d => buka('daftar', { judul: tgl(d, true), saring: t => t.tgl === d })} /></div>
    <div className="kanan"><Temuan a={kata} i={ik} setI={setKe} /><DompetKulit gaya={kata[ik].gaya} /></div></div></Panggung>
    <div className="lantai">{pd ? <Panduan p={pd} /> : <Pasang />}<div className="papan">{urutHome(s).map(k => bagian[k] && <Fragment key={k}>{bagian[k]}</Fragment>)}</div>
      <div className="susunkan"><Tombol jenis="garis" onClick={() => buka('susun')}><ArrowUpDown size={18} />{T`Atur urutan dashboard`}</Tombol></div>
    </div></>
}
