import { T } from '../bahasa.js'
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Car, Check, ChevronDown, Coins, FileText, Plane, ShoppingBag, Utensils } from 'lucide-react'
import { baca, misal, tgl, iso } from '../uang.js'
import { diam, Ikon, Logo, Oyen, useApp, useUang } from '../ui.jsx'
import { Lari } from '../lari.jsx'
import ikonApp from '../assets/icon.png'
import homeId from '../assets/depan/home-id.webp'
import homeEn from '../assets/depan/home-en.webp'
import dompetId from '../assets/depan/dompet-id.webp'
import dompetEn from '../assets/depan/dompet-en.webp'
import budgetId from '../assets/depan/budget-id.webp'
import budgetEn from '../assets/depan/budget-en.webp'
import laporanId from '../assets/depan/laporan-id.webp'
import laporanEn from '../assets/depan/laporan-en.webp'
import homeHpId from '../assets/depan/home-hp-id.webp'
import homeHpEn from '../assets/depan/home-hp-en.webp'
import dompetHpId from '../assets/depan/dompet-hp-id.webp'
import dompetHpEn from '../assets/depan/dompet-hp-en.webp'
import budgetHpId from '../assets/depan/budget-hp-id.webp'
import budgetHpEn from '../assets/depan/budget-hp-en.webp'
import laporanHpId from '../assets/depan/laporan-hp-id.webp'
import laporanHpEn from '../assets/depan/laporan-hp-en.webp'
import '../lari.css'
import './depan.css'

const ke = id => document.getElementById(id)?.scrollIntoView({ behavior: diam() ? 'auto' : 'smooth', block: 'start' })
const KIRI = [13, 11, 8, 5, 2], KANAN = [2, 5, 7, 10, 14]
const Koin = p => <i className="koinO" {...p} />

// Oyen berlari di atas layar aplikasi, mengejar koin yang dijatuhkan pengunjung. Semua gerak lewat ref supaya React tidak menggambar ulang tiap bingkai.
function Arena({ onTangkap, arena, pemicu }) {
  const oy = useRef(), wadah = useRef()
  useEffect(() => {
    const L = arena.current, el = oy.current, W = wadah.current, tenang = diam(), koin = []
    let x = L.clientWidth * .5, tuju = x, gaya = '', arah = 1, raf = 0, lama = 0, sampai = 0, nampak = true, wk = []
    const lebar = () => el.offsetWidth, pasang = g => { if (g !== gaya) { gaya = g; el.classList.remove('diam', 'lari', 'loncat'); el.classList.add(g) } }
    const batas = v => Math.max(lebar() / 2, Math.min(L.clientWidth - lebar() / 2, v)), tanah = () => W.offsetTop
    const taruh = () => { el.style.translate = `${x - lebar() / 2}px 0`; el.style.setProperty('--arah', arah) }
    const tangkap = k => { koin.splice(koin.indexOf(k), 1); k.el.classList.add('tertangkap'); setTimeout(() => k.el.remove(), 500); onTangkap() }
    const langkah = t => {
      const d = Math.min(.04, (t - lama) / 1000 || 0); lama = t
      for (const k of [...koin]) { if (!k.diam) { k.v += 1700 * d; k.y += k.v * d; if (k.y >= 0) { k.y = 0; if (k.v > 260) k.v *= -.42; else k.diam = true } k.el.style.translate = `${k.x - 17}px ${k.y - 34}px` } if (Math.abs(k.x - x) < lebar() * .33 && k.y > -lebar() * .95) { tangkap(k); pasang('loncat'); sampai = t + 420 } }
      const dekat = koin.reduce((a, k) => !a || Math.abs(k.x - x) < Math.abs(a.x - x) ? k : a, null), g = batas(dekat ? dekat.x : tuju), beda = g - x
      if (Math.abs(beda) > 5) { arah = beda > 0 ? 1 : -1; x += arah * Math.min(Math.abs(beda), (dekat ? 430 : 250) * d); if (t > sampai) pasang('lari') } else if (t > sampai) pasang('diam')
      taruh(); raf = nampak && (koin.length || Math.abs(beda) > 5 || t < sampai) ? requestAnimationFrame(langkah) : 0
    }
    const bangun = () => { if (!raf && nampak) { lama = performance.now(); raf = requestAnimationFrame(langkah) } }
    const jatuh = (px, py) => {
      if (tenang) return onTangkap()
      if (koin.length > 11) return
      const e = document.createElement('i'); e.className = 'koinO'; W.append(e); koin.push({ x: Math.max(20, Math.min(L.clientWidth - 20, px)), y: Math.min(-60, py - tanah()), v: 0, el: e }); bangun()
    }
    pemicu.current = () => jatuh(L.clientWidth * (.12 + Math.random() * .76), 60)
    const klik = e => { if (e.target.closest('a,button,input')) return; const r = L.getBoundingClientRect(); jatuh(e.clientX - r.left, e.clientY - r.top) }
    const gerak = e => { if (e.pointerType !== 'mouse' || tenang) return; const v = e.clientX - L.getBoundingClientRect().left; if (Math.abs(v - tuju) > 40) { tuju = v; bangun() } }
    const io = new IntersectionObserver(([e]) => { nampak = e.isIntersecting; if (nampak && !tenang) bangun() }), ro = new ResizeObserver(() => { x = batas(x); tuju = batas(tuju); taruh() })
    io.observe(L); ro.observe(L); taruh(); pasang('diam')
    L.addEventListener('click', klik); L.addEventListener('pointermove', gerak)
    if (!tenang) wk = [[700, .2], [1900, .8], [3300, .36]].map(([t, p]) => setTimeout(() => jatuh(L.clientWidth * p, 60), t))
    return () => { cancelAnimationFrame(raf); wk.forEach(clearTimeout); io.disconnect(); ro.disconnect(); L.removeEventListener('click', klik); L.removeEventListener('pointermove', gerak); koin.forEach(k => k.el.remove()) }
  }, [])
  return <div className="lintasan" ref={wadah} aria-hidden><Lari ref={oy} /></div>
}
const Tumpuk = ({ sisi, dasar, n }) => <div className={'tumpukO t' + sisi} aria-hidden>{dasar.map((t, i) => <i key={i} style={{ '--n': t + Math.min(9, Math.floor((n + (sisi === 'kiri' ? 1 : 0) + i * 2) / 10)) }} />)}</div>

const HP = '(max-width:620px)'
function Pembuka({ layar, layarHp, masuk }) {
  const [n, setN] = useState(0), arena = useRef(), pemicu = useRef()
  return <section className="buka1" ref={arena}><Tumpuk sisi="kiri" dasar={KIRI} n={n} /><Tumpuk sisi="kanan" dasar={KANAN} n={n} />
    <div className="kata"><h1>{T`Uangmu ke mana? Oyen bantu cari.`}</h1><p>{T`Catat dengan satu kalimat, lihat sisa jatah hari ini, dan tahu langkah berikutnya sebelum uangnya habis.`}</p>
      <div className="tombol2"><button type="button" className="btn gelap" onClick={masuk}>{T`Buka AturDuitku`}<ArrowRight size={18} /></button><button type="button" className="btn terang" onClick={() => pemicu.current()}><Coins size={18} />{T`Jatuhkan koin`}</button></div>
      <p className="tangkapan" role="status">{n ? T`Oyen menangkap ${n} koin` : T`Ketuk di mana saja, Oyen akan mengejar koinnya.`}</p></div>
    <div className="layar1"><Arena arena={arena} pemicu={pemicu} onTangkap={() => setN(v => v + 1)} /><picture><source media={HP} srcSet={layarHp} width="640" height="1024" /><img src={layar} width="1280" height="800" alt={T`Tampilan Home AturDuitku dengan data contoh`} /></picture></div></section>
}

// Satu bulan, empat adegan. Posisi gulir menentukan tanggal, adegan, dan tempat Oyen berlari.
const HARI = 31
function Cerita1() {
  const ref = useRef(), jalan = useRef(), [v, setV] = useState({ a: 0, t: 1 }), { u } = useUang()
  useEffect(() => {
    let raf = 0, akhir = 0, dulu = scrollY
    const hitung = () => { raf = 0; const e = ref.current, r = e.getBoundingClientRect(), p = Math.max(0, Math.min(1, -r.top / (r.height - innerHeight))), j = jalan.current; e.style.setProperty('--p', p); if (scrollY !== dulu) j.style.setProperty('--arah', scrollY > dulu ? 1 : -1); dulu = scrollY; setV(o => { const a = Math.min(3, Math.floor(p * 4)), t = 1 + Math.round(p * (HARI - 1)); return o.a === a && o.t === t ? o : { a, t } }) }
    const gulir = () => { if (!raf) raf = requestAnimationFrame(hitung); const j = jalan.current, r = ref.current.getBoundingClientRect(); if (r.top < 0 && r.bottom > innerHeight && !diam()) { j.classList.replace('diam', 'lari'); clearTimeout(akhir); akhir = setTimeout(() => j.classList.replace('lari', 'diam'), 160) } }
    hitung(); addEventListener('scroll', gulir, { passive: true }); addEventListener('resize', gulir)
    return () => { removeEventListener('scroll', gulir); removeEventListener('resize', gulir); cancelAnimationFrame(raf); clearTimeout(akhir) }
  }, [])
  const A = [[T`Gajian kemarin, kok sudah tipis?`, T`Struk di tas, transfer di chat, sisanya lupa. Yang kecil-kecil justru paling sering lolos.`], [T`Ketik satu kalimat. Sudah tercatat.`, T`Nominal, dompet, dan kategorinya dibaca sendiri. Kamu tinggal memeriksa.`], [T`Tiap rupiah punya tempat.`, T`Bagi ke amplop dan budget. Jatah harianmu dihitung ulang setiap kali kamu belanja.`], [T`Akhir bulan, masih ada sisa.`, T`Lihat laporannya, pindahkan sisanya ke goal, lalu mulai bulan baru dengan tenang.`]]
  const catatan = [[Utensils, T`Makan siang`, misal(35), 'f-mango'], [Car, T`Ojek`, misal(18), 'f-sky'], [ShoppingBag, T`Belanja dapur`, misal(120), 'f-pink']]
  return <section className={'cerita1 a' + v.a} id="d-cerita" ref={ref}><div className="lengket">
    <div className="teks">{A.map(([j, k], i) => <div key={i} className={v.a === i ? 'kini1' : ''} aria-hidden={v.a !== i}><h2>{j}</h2><p>{k}</p></div>)}</div>
    <div className="adegan" aria-hidden>
      <div className="tercecer"><span className="struk"><b>{T`Struk`}</b>{T`Kopi`}<em>{u(misalAngka(28))}</em>{T`Parkir`}<em>{u(misalAngka(5))}</em></span><span className="catat1">{T`utang ke Rani, berapa ya?`}</span><span className="gelem">{T`Sudah aku transfer ya`}</span><span className="struk dua1"><b>{T`Struk`}</b>{T`Minimarket`}<em>{u(misalAngka(64))}</em></span></div>
      <div className="ketikan"><span><i>{T`kopi ${misal(28)} gopay`}</i></span></div>
      <div className="barisan1">{catatan.map(([I, n, j, f]) => <span key={n}><i className={'ik ' + f}><I size={18} /></i>{n}<b>{j}</b><Check size={16} /></span>)}</div>
      <div className="amplop1">{[['mango', T`Makan`, 78], ['sky', T`Transportasi`, 46], ['pink', T`Belanja`, 62]].map(([f, n, p]) => <span key={f} className={'f-' + f}><i className="uang1" /><i className="uang1 b" /><b>{n}</b><i className="isi1"><i style={{ '--w': p + '%' }} /></i></span>)}</div>
      <div className="puncak"><span className="kertas1"><FileText size={26} /><b>{T`Laporan bulanan`}</b><i /><i /><i /></span><span className="goal1"><Plane size={26} /><b>{T`Liburan`}</b>100%</span></div>
      <div className="dompet1"><Koin /><Koin /><Koin /><div /></div>
      <Oyen gaya={['think', 'guide', 'save', 'cheer'][v.a]} key={v.a} />
    </div>
    <div className="bulan1"><Lari ref={jalan} /><div>{Array.from({ length: HARI }, (_, i) => <i key={i} className={i < v.t ? 'lalu1' : ''} />)}</div><b>{v.t === HARI ? T`Akhir bulan` : T`Tanggal ${v.t}`}</b></div>
  </div></section>
}
const misalAngka = n => baca('x ' + misal(n), [{ id: 1, nama: 'x' }], 1).jml || n

function Coba() {
  const { s, masuk } = useApp(), { U } = useUang(), [q, setQ] = useState(''), [g, setG] = useState(''), b = baca(q, s.dompet, s.aktif), d = s.dompet.find(x => x.id === b.dompet), k = s.kat.find(x => x.id === b.kat)
  const contoh = [T`kopi ${misal(25)} gopay`, T`bensin ${misal(50)} tunai`, T`dapat bonus ${misal(500)} bca`]
  return <section className="coba1" id="d-coba"><div><h2>{T`Coba dulu di sini.`}</h2><p>{T`Tulis seperti mengirim pesan. Oyen membaca nominal, dompet, dan kategorinya.`}</p>
    <form onSubmit={e => { e.preventDefault(); if (!b.jml) return setG(T`Tambahkan nominalnya, misalnya ${misal(25)}.`); masuk() }}><input id="coba" aria-label={T`Catat transaksi dengan kalimat`} autoComplete="off" value={q} placeholder={contoh[0]} onChange={e => { setQ(e.target.value); setG('') }} /><button className="btn gelap">{T`Masuk dan mulai catat`}</button></form>{g && <p className="salah" role="alert">{g}</p>}
    <div className="chips">{contoh.map(c => <button type="button" className="chip" key={c} onClick={() => { setQ(c); setG('') }}>{c}</button>)}</div></div>
    <div className="hasil1" aria-live="polite"><Oyen gaya={b.jml ? 'cheer' : 'think'} /><div>{b.jml ? <><small>{b.tipe === 'in' ? T`Uang masuk` : b.tipe === 'out' ? T`Uang keluar` : T`Transfer`}</small><strong>{U(b.jml)}</strong><b>{b.ket}</b><p>{d && <span><Logo d={d} size={22} />{d.nama}</span>}{k && <span><Ikon n={k.ikon} size={17} />{k.nama}</span>}<span>{b.tgl === iso() ? T`Hari ini` : tgl(b.tgl)}</span></p></> : <><b>{T`Oyen menunggu kalimatmu`}</b><p>{T`Pilih satu contoh kalau bingung mulai dari mana.`}</p></>}</div></div></section>
}

export default function Depan() {
  const { s, masuk, gantiBahasa } = useApp(), en = s.set.bahasa === 'en'
  const fitur = [['dompet', 'c-ungu', [en ? dompetEn : dompetId, en ? dompetHpEn : dompetHpId], T`Dompet`, T`Semua dompet dalam satu tumpukan.`, T`Bank, e-wallet, dan tunai. Seret satu kartu ke kartu lain untuk transfer.`], ['budget', 'c-mango', [en ? budgetEn : budgetId, en ? budgetHpEn : budgetHpId], T`Budget`, T`Tahu batasnya sebelum lewat.`, T`Geser alokasi tiap kategori dan bandingkan dengan laju ideal hari ini.`], ['laporan', 'c-mint', [en ? laporanEn : laporanId, en ? laporanHpEn : laporanHpId], T`Laporan`, T`Satu bulan jadi satu PDF.`, T`Ringkasan, riwayat, grafik, budget, dan skor keuanganmu, siap disimpan.`]]
  const tanya = [[T`Datanya disimpan di mana?`, T`Di akunmu, jadi bisa dibuka dari HP dan laptop. Kamu juga bisa mengunduh cadangannya kapan saja lewat menu Setting.`], [T`Kapan akun baru bisa dipakai?`, T`Setelah daftar, admin mencocokkan pembayaranmu lalu membuka akses. Halaman tunggunya terbuka sendiri begitu akunmu aktif.`], [T`Apakah tersambung ke rekening bank?`, T`Tidak. Kamu mencatat sendiri, atau mengimpor mutasi PDF dan CSV dari bank. Berkasnya dibaca di perangkatmu dan tidak dikirim ke mana pun.`], [T`Mutasi bank mana yang bisa diimpor?`, T`BCA, Mandiri, BNI, BRI, BSI, CIMB, Jenius, Permata, BTN, GoPay, OVO, DANA, dan ShopeePay. Bank lain dicoba dibaca dengan pola umum.`], [T`Bisa pakai mata uang selain Rupiah?`, T`Bisa. Tersedia Ringgit Malaysia, Dolar Singapura, Baht Thailand, dan Dinar Tunisia, juga bahasa Inggris.`]]
  return <div className="depan1"><a className="lompat" href="#d-isi" onClick={e => { e.preventDefault(); document.getElementById('d-isi').focus() }}>{T`Langsung ke isi`}</a>
    <header className="nav1"><button type="button" className="merek1" onClick={() => scrollTo({ top: 0, behavior: diam() ? 'auto' : 'smooth' })}><img src={ikonApp} width="34" height="34" alt="" />{T`AturDuitku`}</button><nav aria-label={T`Bagian halaman`}>{[['d-cerita', T`Cara kerja`], ['d-fitur', T`Fitur`], ['d-coba', T`Coba`], ['d-tanya', T`Tanya jawab`]].map(([k, t]) => <button type="button" key={k} onClick={() => ke(k)}>{t}</button>)}</nav><button type="button" className="bhs1" aria-label={en ? 'Ganti ke Bahasa Indonesia' : 'Switch to English'} lang={en ? 'id' : 'en'} onClick={() => gantiBahasa(en ? 'id' : 'en')}>{en ? 'ID' : 'EN'}</button><button type="button" className="btn masuk1" onClick={masuk}>{T`Buka aplikasi`}</button></header>
    <main id="d-isi" tabIndex={-1}><Pembuka layar={en ? homeEn : homeId} layarHp={en ? homeHpEn : homeHpId} masuk={masuk} /><Cerita1 />
      <section className="fitur1" id="d-fitur"><h2>{T`Tiga hal yang paling sering kamu buka.`}</h2>{fitur.map(([k, c, g, l, j, p], i) => <article key={k} className={c} style={{ '--i': i }}><span className="tab1">{l}</span><div><div><h3>{j}</h3><p>{p}</p><button type="button" className="btn" onClick={masuk}>{T`Buka ${l}`}<ArrowRight size={17} /></button></div><picture><source media={HP} srcSet={g[1]} width="640" height="1024" /><img src={g[0]} width="1100" height="700" loading="lazy" alt={T`Tampilan ${l} dengan data contoh`} /></picture></div></article>)}</section>
      <Coba /><section className="tanya1" id="d-tanya"><h2>{T`Yang sering ditanyakan`}</h2><div>{tanya.map(([q, a]) => <details key={q}><summary>{q}<ChevronDown size={20} aria-hidden /></summary><p>{a}</p></details>)}</div></section></main>
    <footer className="kaki1"><div><h2>{T`Mulai dari satu catatan.`}</h2><button type="button" className="btn terang" onClick={masuk}>{T`Buka AturDuitku`}<ArrowRight size={18} /></button></div><Lari gaya="diam" /><p><span>{T`AturDuitku`}</span><a href="https://wa.me/6287785472696" target="_blank" rel="noreferrer">{T`WhatsApp`}</a><a href="https://instagram.com/iksanarsana" target="_blank" rel="noreferrer">{T`Instagram`}</a></p></footer></div>
}
