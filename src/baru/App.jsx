import { useCallback, useEffect, useMemo, useState } from 'react'
import { Bell, CalendarCheck, ChartColumn, ChartPie, Ellipsis, Eye, EyeOff, Goal, HandCoins, HardDrive, House, Landmark, Mail, Moon, Plus, Search, Settings, ShieldCheck, Sun, TriangleAlert, Wallet, ArrowLeftRight } from 'lucide-react'
import { adminkah, contoh, STAGE, tampak, VERSI } from './data.js'
import { bhs, pakaiBahasa, T } from './bahasa.js'
import { habitInfo, kabar, periksa, reducer, ringkas, terap } from './buku.js'
import { pakaiUang, singkat } from './uang.js'
import { Ctx, Kosong, Oyen, Sheet, Tombol, useApp, useUang } from './ui.jsx'
import { pencapaian } from './temuan.js'
import { LEMBAR } from './lembar.jsx'
import { Cari, Obrolan } from './oyen.jsx'
import { Geser, NavTetap } from './gerak.jsx'
import ikonApp from './assets/icon.png'
import Home from './pages/Home.jsx'
import { Dompet, Transaksi } from './pages/uang.jsx'
import { Budget, Amplop, Goals } from './pages/rencana.jsx'
import { Habit, Aset, Utang } from './pages/pantau.jsx'
import { Laporan, Setting, Admin } from './pages/lainnya.jsx'
import Depan from './pages/Depan.jsx'

export const MENU = [
  ['Harian', [['home', 'Home', House], ['dompet', 'Dompet', Wallet], ['transaksi', 'Transaksi', ArrowLeftRight], ['budget', 'Budget', ChartPie]]],
  ['Rencana', [['amplop', 'Amplop', Mail], ['goals', 'Goals', Goal], ['habit', 'Habit', CalendarCheck], ['aset', 'Aset', Landmark], ['utang', 'Utang', HandCoins]]],
  ['Lainnya', [['laporan', 'Laporan', ChartColumn], ['setting', 'Setting', Settings], ['admin', 'Admin', ShieldCheck]]]]
const HAL = { home: Home, dompet: Dompet, transaksi: Transaksi, budget: Budget, amplop: Amplop, goals: Goals, habit: Habit, aset: Aset, utang: Utang, laporan: Laporan, setting: Setting, admin: Admin }
const KUNCI = 'aturduitku_ui_v1'

const muat = () => { try { const d = JSON.parse(localStorage.getItem(KUNCI)); if (d?.v === VERSI) return d } catch { } return contoh() }
const bacaSimpan = s => { try { localStorage.setItem(KUNCI, JSON.stringify(s)); return true } catch { return false } }
// Alamat tanpa menu membuka halaman depan, kecuali perangkat ini sudah pernah masuk ke aplikasi.
const PERNAH = 'aturduitku_buka', pernah = () => { try { return !!localStorage[PERNAH] } catch { return false } }
const rute = () => { const h = location.hash.slice(1); return HAL[h] ? h : h === 'depan' || !pernah() ? 'depan' : 'home' }
const gelapSistem = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches }

export default function App() {
  const [s, setS] = useState(muat), [hal, setHal] = useState(rute), [lembar, setLembar] = useState(null), [toast, setToast] = useState(null), [sistem, setSistem] = useState(gelapSistem), [saring, setSaring] = useState(null), [raya, setRaya] = useState(null), [aman, setAman] = useState({ ok: true, n: 0 })
  // Bahasa dan mata uang dipasang sebelum apa pun dihitung atau digambar.
  pakaiBahasa(s.set.bahasa); pakaiUang(s.set.uang)
  const r = useMemo(() => ringkas(s), [s]), h = useMemo(() => habitInfo(s), [s])
  const gelap = s.set.tema === 'auto' ? sistem : s.set.tema === 'gelap'
  useEffect(() => { const ok = bacaSimpan(s); setAman(v => ({ ok, n: v.n + 1 })) }, [s])
  useEffect(() => { if (!raya) return; const t = setTimeout(() => setRaya(null), 4200); return () => clearTimeout(t) }, [raya])
  useEffect(() => { if (hal !== 'depan') try { localStorage[PERNAH] = '1' } catch { /* penyimpanan diblokir */ } }, [hal])
  useEffect(() => { document.documentElement.lang = s.set.bahasa === 'en' ? 'en' : 'id' }, [s.set.bahasa])
  useEffect(() => { document.documentElement.dataset.mode = gelap ? 'gelap' : 'terang' }, [gelap])
  useEffect(() => {
    const f = () => { setHal(rute()); setLembar(null); scrollTo(0, 0) }, g = () => setSistem(gelapSistem()), m = matchMedia('(prefers-color-scheme:dark)'), o = new MutationObserver(g)
    const k = e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setLembar({ n: 'cari' }) } }
    // Tab lain yang menyimpan data membuat tab ini ikut diperbarui.
    const st = e => { if (e.key === KUNCI && e.newValue) { setS(muat()); setToast(null) } }
    addEventListener('hashchange', f); m.addEventListener('change', g); o.observe(document.documentElement, { attributeFilter: ['data-theme'] }); addEventListener('keydown', k); addEventListener('storage', st)
    return () => { removeEventListener('hashchange', f); m.removeEventListener('change', g); o.disconnect(); removeEventListener('keydown', k); removeEventListener('storage', st) }
  }, [])
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), toast.balik ? 6000 : 4000); return () => clearTimeout(t) }, [toast])

  const buka = useCallback((n, p = {}) => setLembar({ n, p, k: Date.now() }), []), tutup = useCallback(() => setLembar(null), [])
  const go = (p, f) => { setSaring(f || null); setLembar(null); if (rute() === p) scrollTo({ top: 0, behavior: 'smooth' }); else location.hash = p }
  const act = (a, pesan) => { const n = reducer(s, a); setS(n); if (!['ganti', 'mata'].includes(a.type)) setRaya(pencapaian(s, n, h, habitInfo(n))); setToast(pesan ? { pesan, balik: s, k: Date.now() } : null) }
  const catat = (tx, edit) => {
    const g = periksa(edit ? terap(s, edit, -1) : s, tx); if (g) return g
    act(edit ? { type: 'edit', tx: { ...tx, id: edit.id } } : { type: 'tx', tx }, edit ? T`Perubahan disimpan` : { in: T`${tx.ket} masuk`, tf: T`Transfer dicatat`, nabung: T`Dana ${tx.ket} bertambah`, isi: T`Amplop ${tx.ket} terisi`, koreksi: T`Saldo disesuaikan` }[tx.tipe] || T`${tx.ket} dicatat, ${s.set.sembunyi ? '' : singkat(tx.jml)}`.replace(/, $/, ''))
    return null
  }
  const app = { s, r, h, act, catat, buka, tutup, go, hal, gelap, aman, saring, setSaring, info: pesan => setToast({ pesan, k: Date.now() }), tanya: p => buka('tanya', p), notif: kabar(s, r) }
  const P = hal === 'admin' && !adminkah(s) ? Terkunci : HAL[hal], L = lembar && ({ cari: Cari, obrolan: Obrolan, menu: MenuHP, notif: Notif }[lembar.n] || LEMBAR[lembar.n])
  const bar = MENU.flatMap(m => m[1]).filter(([k]) => tampak(s, k) && k !== 'setting' && k !== 'admin').slice(0, 4)
  return <Ctx.Provider value={app}>{hal === 'depan' ? <Depan /> : <>
    <a className="lompat" href="#isi" onClick={e => { e.preventDefault(); document.getElementById('isi').focus() }}>{T`Langsung ke isi`}</a>
    <div className="app">
      <aside><a className="merek" href="#home"><img src={ikonApp} width="34" height="34" alt="" />{T`AturDuitku`}</a>
        <nav aria-label={T`Menu utama`}>{MENU.filter(([, m]) => m.some(([k]) => tampak(s, k))).map(([g, m]) => <div key={g}><small>{T(g)}</small>{m.filter(([k]) => tampak(s, k)).map(([k, t, I]) => <a key={k} href={'#' + k} className={'f-' + STAGE[k]} aria-current={hal === k ? 'page' : null} onClick={() => setSaring(null)}><I size={19} aria-hidden />{T(t)}</a>)}</div>)}</nav>
        <Tersimpan /><button type="button" className="tanya" onClick={() => buka('obrolan')}><Oyen gaya="guide" /><span>{T`${<b>{T`Dokter Keuangan`}</b>}Tanya Oyen`}</span></button></aside>
      <main id="isi" className={'f-' + STAGE[hal]} tabIndex={-1} key={hal}><P /></main>
    </div>
    <NavTetap layoutRoot className="bawah" aria-label={T`Menu bawah`}><div>{bar.map(([k, t, I]) => <a key={k} href={'#' + k} aria-current={hal === k ? 'page' : null} onClick={() => setSaring(null)}>{hal === k && <Geser id="bawah" />}<I size={21} aria-hidden />{bhs === 'en' && k === 'transaksi' ? 'Activity' : T(t)}</a>)}<button type="button" aria-current={bar.every(b => b[0] !== hal) ? 'page' : null} onClick={() => buka('menu')}>{bar.every(b => b[0] !== hal) && <Geser id="bawah" />}<Ellipsis size={21} aria-hidden />{T`Menu`}</button></div><button type="button" className="plus" aria-label={T`Catat transaksi`} onClick={() => buka('tx')}><Plus size={26} /></button></NavTetap></>}
    {L && <L key={lembar.k} tutup={tutup} {...lembar.p} />}
    <div className="toastwrap" role="status">{toast && <div className="toast" key={toast.k}>{toast.balik && <Centang />}<span>{toast.pesan}</span>{toast.balik && <button type="button" onClick={() => { setS(toast.balik); setToast(null); setRaya(null) }}>{T`Urungkan`}</button>}</div>}</div>
    {raya && <div className="raya" role="status"><div aria-hidden>{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ '--x': `${(i * 47) % 100}%`, '--d': `${(i % 7) * .09}s`, '--w': `var(--c${i % 5 + 1})`, '--p': `${(i * 73) % 360}deg` }} />)}</div><button type="button" onClick={() => setRaya(null)}><Oyen gaya="cheer" /><span><b>{raya.judul}</b><small>{raya.isi}</small></span></button></div>}
  </Ctx.Provider>
}
// Salah catat dari browser selama sesi ini, ditampilkan di panel Admin.
export const galat = []
addEventListener('error', e => { if (galat.push({ jam: new Date(), pesan: String(e.message || e.type).slice(0, 160) }) > 20) galat.shift() })
addEventListener('unhandledrejection', e => { if (galat.push({ jam: new Date(), pesan: String(e.reason?.message || e.reason).slice(0, 160) }) > 20) galat.shift() })
const Terkunci = () => { const { buka } = useApp(); return <Panggung judul={T`Admin`}><Kosong judul={T`Halaman ini khusus admin`} gaya="guide">{T`Masuk dengan akun admin untuk membukanya.`}</Kosong><div className="tengah"><Tombol onClick={() => buka('masuk')}>{T`Masuk`}</Tombol></div></Panggung> }
const Centang = () => <svg className="centang2" viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="12" r="10" /><path d="M7 12.4l3.4 3.4 6.6-7.4" /></svg>
// Keadaan penyimpanan yang sebenarnya: hanya di perangkat ini, atau gagal.
export const Tersimpan = () => { const { aman } = useApp(); return <p className={'sinkron' + (aman.ok ? '' : ' x')} role={aman.ok ? undefined : 'alert'}><i key={aman.n}>{aman.ok ? <HardDrive size={16} aria-hidden /> : <TriangleAlert size={16} aria-hidden />}</i>{aman.ok ? T`Tersimpan di perangkat ini` : T`Gagal tersimpan, penyimpanan penuh`}</p> }
function MenuHP({ tutup }) {
  const { s, hal, go, buka } = useApp()
  return <Sheet judul={T`Semua menu`} onClose={tutup}><div className="menuhp">{MENU.flatMap(m => m[1]).filter(([k]) => tampak(s, k)).map(([k, t, I]) => <button type="button" key={k} className={'f-' + STAGE[k]} aria-current={hal === k ? 'page' : null} onClick={() => go(k)}><I size={22} aria-hidden />{T(t)}</button>)}</div><button type="button" className="tanya" onClick={() => buka('obrolan')}><Oyen gaya="guide" /><span>{T`${<b>{T`Dokter Keuangan`}</b>}Tanya Oyen soal uangmu`}</span></button><Tersimpan /></Sheet>
}
function Notif({ tutup }) {
  const { s, notif, go, act } = useApp(), { u } = useUang()
  return <Sheet judul={T`Pemberitahuan`} onClose={tutup} aksi={notif.length > 0 && <Tombol jenis="garis" onClick={() => act({ type: 'atur', nilai: { tepis: [...s.tepis, ...notif.map(n => n.id)].slice(-200) } })}>{T`Tandai semua sudah dibaca`}</Tombol>}>{notif.length ? <ul className="cek tekan">{notif.map(n => <li key={n.id}><button type="button" onClick={() => go(n.ke)}><span><b>{n.judul}</b><small>{n.isi.map(x => typeof x === 'number' ? u(x) : x).join(' · ')}</small></span></button></li>)}</ul> : <div className="kosong"><Oyen gaya="cheer" /><b>{T`Semua beres`}</b><p>{T`Tagihan, budget, dan quest yang perlu perhatian akan muncul di sini.`}</p></div>}</Sheet>
}
export function Panggung({ warna, judul, ket, aksi, children }) {
  const { s, act, buka, hal, gelap, notif, aman } = useApp()
  return <section className={'panggung f-' + (warna || STAGE[hal])}><div className="atas">
    <button type="button" className="cari" onClick={() => buka('cari')}><Search size={18} aria-hidden /><span>{T`Cari atau ketik transaksi`}</span><kbd>{T`Ctrl K`}</kbd></button>
    <button type="button" className="bulat" aria-label={s.set.sembunyi ? T`Tampilkan nominal` : T`Sembunyikan nominal`} aria-pressed={s.set.sembunyi} onClick={() => act({ type: 'set', set: { sembunyi: !s.set.sembunyi } })}>{s.set.sembunyi ? <EyeOff size={20} /> : <Eye size={20} />}</button>
    <button type="button" className="bulat" aria-label={gelap ? T`Pakai tema terang` : T`Pakai tema gelap`} onClick={() => act({ type: 'set', set: { tema: gelap ? 'terang' : 'gelap' } })}>{gelap ? <Sun size={20} /> : <Moon size={20} />}</button>
    <button type="button" className="bulat" aria-label={T`Pemberitahuan, ${notif.length} baru`} onClick={() => buka('notif')}><Bell size={20} />{notif.length > 0 && <i>{notif.length}</i>}</button>
    <button type="button" className="bulat oy" aria-label={T`Tanya Oyen, Dokter Keuangan`} onClick={() => buka('obrolan')}><Oyen gaya="wave" /></button></div>{!aman.ok && <Tersimpan />}
    {judul && <header className="kepala"><div><h1>{judul}</h1>{ket && <p>{ket}</p>}</div>{aksi && <div className="aksi">{aksi}</div>}</header>}{children}</section>
}
