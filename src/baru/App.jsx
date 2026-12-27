import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Bell, CalendarCheck, ChartColumn, ChartPie, CircleCheck, CloudOff, Ellipsis, Eye, EyeOff, Goal, HandCoins, House, Landmark, Mail, Moon, Plus, RefreshCw, Search, Settings, ShieldCheck, Sun, TriangleAlert, Wallet, ArrowLeftRight } from 'lucide-react'
import { contoh, gantiBahasa, STAGE, tampak } from './data.js'
import { bhs, pakaiBahasa, T } from './bahasa.js'
import { habitInfo, kabar, ringkas } from './buku.js'
import { keBaru } from './jembatan.js'
import { lakukan } from './pembukuan.js'
import { bacaPerangkat, pilahSetelan, rapikanPesan, tulisPerangkat } from './perangkat.js'
import { iso, pakaiUang, singkat } from './uang.js'
import { normalizeCurrency } from '../moneyFormat.js'
import { Bentrok, Gerbang } from './Gerbang.jsx'
import { Ctx, Kosong, Oyen, Sheet, Tombol, useApp, useUang } from './ui.jsx'
import { pencapaian } from './temuan.js'
import { LEMBAR } from './lembar.jsx'
import { Cari, Obrolan } from './oyen.jsx'
import { HapusSemua, PulihAdmin, Sandi } from './akun.jsx'
import { Gerak, Geser, NavTetap } from './gerak.jsx'
import ikonApp from './assets/icon.png'
import Home from './pages/Home.jsx'
import { Dompet, Transaksi } from './pages/uang.jsx'
import { Budget, Amplop, Goals } from './pages/rencana.jsx'
import { Habit, Aset, Utang } from './pages/pantau.jsx'
import { Laporan, Setting, Admin } from './pages/lainnya.jsx'
import Depan from './pages/Depan.jsx'
import './gaya.css'

export const MENU = [
  ['Harian', [['home', 'Home', House], ['dompet', 'Dompet', Wallet], ['transaksi', 'Transaksi', ArrowLeftRight], ['budget', 'Budget', ChartPie]]],
  ['Rencana', [['amplop', 'Amplop', Mail], ['goals', 'Goals', Goal], ['habit', 'Habit', CalendarCheck], ['aset', 'Aset', Landmark], ['utang', 'Utang', HandCoins]]],
  ['Lainnya', [['laporan', 'Laporan', ChartColumn], ['setting', 'Setting', Settings], ['admin', 'Admin', ShieldCheck]]]]
const HAL = { home: Home, dompet: Dompet, transaksi: Transaksi, budget: Budget, amplop: Amplop, goals: Goals, habit: Habit, aset: Aset, utang: Utang, laporan: Laporan, setting: Setting, admin: Admin }
const gudang = () => { try { return localStorage } catch { return null } }
const rute = () => { const h = location.hash.slice(1); return h === 'depan' || HAL[h] ? h : 'home' }
const gelapSistem = () => matchMedia('(prefers-color-scheme:dark)').matches
// Tanggal hari ini. Dicek tiap setengah menit dan saat aplikasi dibuka lagi, supaya hari baru langsung terpakai.
const useHari = () => {
  const [k, setK] = useState(iso())
  useEffect(() => { const f = () => setK(iso()), t = setInterval(f, 3e4); document.addEventListener('visibilitychange', f); return () => { clearInterval(t); document.removeEventListener('visibilitychange', f) } }, [])
  return k
}

// `otak` berisi data akun, login, sinkronisasi, admin, dan AI dari src/App.jsx. Berkas di folder ini hanya menggambar dan mengirim perintah.
export default function Tampilan({ otak }) {
  const [alat, setAlat] = useState(() => bacaPerangkat(gudang())), [sistem, setSistem] = useState(gelapSistem), { bahasa, tahap } = otak
  pakaiBahasa(bahasa)
  const gelap = alat.tema === 'auto' ? sistem : alat.tema === 'gelap', ubahAlat = useCallback(isi => { tulisPerangkat(gudang(), isi); setAlat(a => ({ ...a, ...isi })) }, [])
  useEffect(() => { const m = matchMedia('(prefers-color-scheme:dark)'), g = () => setSistem(gelapSistem()); m.addEventListener('change', g); return () => m.removeEventListener('change', g) }, [])
  useLayoutEffect(() => { document.documentElement.dataset.mode = gelap && tahap !== 'depan' ? 'gelap' : 'terang' }, [gelap, tahap])
  useEffect(() => { document.documentElement.lang = bahasa === 'en' ? 'en' : 'id'; document.title = tahap === 'depan' ? T`AturDuitku, catat uang dan atur budget bulanan` : 'AturDuitku' }, [bahasa, tahap])
  return <Gerak>{tahap === 'depan' ? <Tamu key={bahasa} otak={otak} masuk={() => { location.hash = 'login' }} /> : tahap === 'app' ? <Isi {...{ otak, alat, ubahAlat, gelap }} /> : <Gerbang otak={otak} />}</Gerak>
}
// Halaman depan memakai data contoh. Tidak ada yang ditulis ke akun mana pun.
function Tamu({ otak, masuk }) {
  pakaiUang('IDR')
  const s = useMemo(() => gantiBahasa(contoh(), otak.bahasa), [otak.bahasa]), r = useMemo(() => ringkas(s), [s])
  return <Ctx.Provider value={{ s, r, masuk, gantiBahasa: otak.gantiBahasa }}><Depan /></Ctx.Provider>
}

function Isi({ otak, alat, ubahAlat, gelap }) {
  const { data, simpan, bahasa, akun } = otak, kini = useHari()
  pakaiUang(normalizeCurrency(data.currency))
  const ui = useMemo(() => ({ ...alat, bahasa, email: akun.email, admin: akun.admin }), [alat, bahasa, akun.email, akun.admin]), s = useMemo(() => keBaru(data, ui, kini), [data, ui, kini])
  const r = useMemo(() => ringkas(s, kini), [s, kini]), h = useMemo(() => habitInfo(s, kini), [s, kini]), notif = useMemo(() => kabar(s, r, kini), [s, r, kini])
  const [hal, setHal] = useState(rute), [lembar, setLembar] = useState(null), [toast, setToast] = useState(null), [saring, setSaring] = useState(null), [raya, setRaya] = useState(null)
  // Data terbaru, supaya beberapa perintah berurutan tidak saling menimpa sebelum layar digambar ulang.
  const terbaru = useRef(data), noAkhir = useRef(0)
  useLayoutEffect(() => { terbaru.current = data }, [data])
  useEffect(() => { if (!raya) return; const t = setTimeout(() => setRaya(null), 4200); return () => clearTimeout(t) }, [raya])
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), toast.balik ? 6000 : 4500); return () => clearTimeout(t) }, [toast])
  useEffect(() => { if (otak.pesan) setToast({ pesan: T(rapikanPesan(otak.pesan)), k: Date.now() }) }, [otak.pesan])
  useEffect(() => { otak.setHal(hal) }, [hal])
  const buka = useCallback((n, p = {}) => setLembar({ n, p, k: Date.now() }), []), tutup = useCallback(() => setLembar(null), [])
  const go = (p, f) => { setSaring(f || null); setLembar(null); if (rute() === p) scrollTo({ top: 0, behavior: 'smooth' }); else location.hash = p }
  useEffect(() => {
    const f = () => { setHal(rute()); setLembar(null); scrollTo(0, 0) }, k = e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setLembar({ n: 'cari', k: Date.now() }) } }
    addEventListener('hashchange', f); addEventListener('keydown', k); return () => { removeEventListener('hashchange', f); removeEventListener('keydown', k) }
  }, [])
  // Permintaan membuka halaman atau lembar dari luar: pintasan ikon aplikasi dan jawaban AI.
  useEffect(() => { const p = otak.perintah; if (!p) return; if (p.hal && rute() !== p.hal) { history.replaceState(null, '', '#' + p.hal); setHal(p.hal) } if (p.lembar) buka(p.lembar, p.isi); otak.selesaiPerintah() }, [otak.perintah])
  // Pemberitahuan HP untuk hal yang mendesak, satu kali untuk tiap kejadian.
  useEffect(() => {
    const n = notif.find(n => /^[ukt]/.test(n.id)); if (!n || !('Notification' in window) || Notification.permission !== 'granted') return
    try { const k = 'aturduitku_alert_' + n.id; if (localStorage.getItem(k)) return; new Notification(n.judul, { body: n.isi.map(x => typeof x === 'number' ? s.set.sembunyi ? '' : singkat(x) : x).filter(Boolean).join(', '), icon: '/icon-192.png', tag: 'aturduitku-alert' }); localStorage.setItem(k, '1') } catch { /* tidak didukung browser ini */ }
  }, [notif])

  const jalan = (a, pesan) => {
    let b = a
    if (a.type === 'set') { const p = pilahSetelan(a.set); if (p.bahasa) otak.gantiBahasa(p.bahasa); if (Object.keys(p.perangkat).length) ubahAlat(p.perangkat); b = p.akun && { type: 'set', set: p.akun } }
    if (a.type === 'atur' && 'aktif' in a.nilai) { const { aktif, ...n } = a.nilai; ubahAlat({ aktif }); b = Object.keys(n).length ? { type: 'atur', nilai: n } : null }
    if (!b) { if (pesan) setToast({ pesan, k: Date.now() }); return {} }
    const lama = terbaru.current, id = Math.max(Date.now(), noAkhir.current + 1), x = lakukan(lama, b, { kini, id }); if (x.error) return x
    noAkhir.current = id + (a.tx?.length || a.baris?.length || 0) + 2
    if (x.state === lama) return x
    terbaru.current = x.state; simpan(x.state)
    if (!['impor', 'mata', 'set'].includes(a.type)) { const n = keBaru(x.state, ui, kini); setRaya(pencapaian(s, n, h, habitInfo(n, kini))) }
    setToast(pesan ? { pesan: typeof pesan === 'function' ? pesan(x.info) : pesan, balik: lama, sesudah: x.state, k: Date.now() } : null)
    return x
  }
  const info = pesan => setToast({ pesan, k: Date.now() })
  // act menampilkan sendiri pesan gagalnya. catat mengembalikannya, untuk ditulis di dekat isian.
  const act = (a, pesan) => { const { error } = jalan(a, pesan); if (error) setToast({ pesan: error, salah: true, k: Date.now() }); return error || null }
  const catat = (tx, edit) => jalan(edit ? { type: 'edit', id: edit.id, tx } : { type: 'tx', tx }, edit ? T`Perubahan disimpan` : { in: T`${tx.ket} masuk`, tf: T`Transfer dicatat`, nabung: T`Dana ${tx.ket} bertambah`, isi: T`Amplop ${tx.ket} terisi`, balik: T`Uang kembali ke dompet` }[tx.tipe] || T`${tx.ket} dicatat, ${s.set.sembunyi ? '' : singkat(tx.jml)}`.replace(/, $/, '')).error || null
  const urungkan = () => { const t = toast; setRaya(null); if (terbaru.current !== t.sesudah) return info(T`Datamu sudah berubah lagi, jadi langkah ini tidak bisa diurungkan.`); terbaru.current = t.balik; simpan(t.balik); setToast(null) }

  const app = { s, r, h, otak, kini, act, jalan, catat, buka, tutup, go, hal, gelap, saring, setSaring, info, tanya: p => buka('tanya', p), notif }
  const P = hal === 'admin' && !akun.admin ? Terkunci : HAL[hal], L = lembar && ({ cari: Cari, obrolan: Obrolan, menu: MenuHP, notif: Notif, sandi: Sandi, hapusSemua: HapusSemua }[lembar.n] || LEMBAR[lembar.n])
  const bar = MENU.flatMap(m => m[1]).filter(([k]) => tampak(s, k) && k !== 'setting' && k !== 'admin').slice(0, 4)
  if (hal === 'depan') return <Tamu otak={otak} masuk={() => go('home')} />
  return <Ctx.Provider value={app}>
    <a className="lompat" href="#isi" onClick={e => { e.preventDefault(); document.getElementById('isi').focus() }}>{T`Langsung ke isi`}</a>
    <div className="app">
      <aside><a className="merek" href="#home"><img src={ikonApp} width="34" height="34" alt="" />{T`AturDuitku`}</a>
        <nav aria-label={T`Menu utama`}>{MENU.filter(([, m]) => m.some(([k]) => tampak(s, k))).map(([g, m]) => <div key={g}><small>{T(g)}</small>{m.filter(([k]) => tampak(s, k)).map(([k, t, I]) => <a key={k} href={'#' + k} className={'f-' + STAGE[k]} aria-current={hal === k ? 'page' : null} onClick={() => setSaring(null)}><I size={19} aria-hidden />{T(t)}</a>)}</div>)}</nav>
        <Tersimpan /><button type="button" className="tanya" onClick={() => buka('obrolan')}><Oyen gaya="guide" /><span>{T`${<b>{T`Dokter Keuangan`}</b>}Tanya Oyen`}</span></button></aside>
      <main id="isi" className={'f-' + STAGE[hal]} tabIndex={-1} key={hal}><P /></main>
    </div>
    <NavTetap layoutRoot className="bawah" aria-label={T`Menu bawah`}><div>{bar.map(([k, t, I]) => <a key={k} href={'#' + k} aria-current={hal === k ? 'page' : null} onClick={() => setSaring(null)}>{hal === k && <Geser id="bawah" />}<I size={21} aria-hidden />{bhs === 'en' && k === 'transaksi' ? 'Activity' : T(t)}</a>)}<button type="button" aria-current={bar.every(b => b[0] !== hal) ? 'page' : null} onClick={() => buka('menu')}>{bar.every(b => b[0] !== hal) && <Geser id="bawah" />}<Ellipsis size={21} aria-hidden />{T`Menu`}</button></div><button type="button" className="plus" aria-label={T`Catat transaksi`} onClick={() => buka('tx')}><Plus size={26} /></button></NavTetap>
    {L && <L key={lembar.k} tutup={tutup} {...lembar.p} />}
    {otak.admin?.pulih.form && <PulihAdmin />}
    {otak.bentrok && <Bentrok otak={otak} />}
    <div className="toastwrap" role="status">{toast && <div className={'toast' + (toast.salah ? ' salah2' : '')} key={toast.k}>{toast.balik && <Centang />}{toast.salah && <TriangleAlert size={20} aria-hidden />}<span>{toast.pesan}</span>{toast.balik && <button type="button" onClick={urungkan}>{T`Urungkan`}</button>}</div>}</div>
    {raya && <div className="raya" role="status"><div aria-hidden>{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ '--x': `${(i * 47) % 100}%`, '--d': `${(i % 7) * .09}s`, '--w': `var(--c${i % 5 + 1})`, '--p': `${(i * 73) % 360}deg` }} />)}</div><button type="button" onClick={() => setRaya(null)}><Oyen gaya="cheer" /><span><b>{raya.judul}</b><small>{raya.isi}</small></span></button></div>}
  </Ctx.Provider>
}
const Terkunci = () => { const { go } = useApp(); return <Panggung judul={T`Admin`}><Kosong judul={T`Halaman ini khusus admin`} gaya="guide">{T`Akun yang sedang dipakai bukan akun admin.`}</Kosong><div className="tengah"><Tombol onClick={() => go('home')}>{T`Kembali ke Home`}</Tombol></div></Panggung> }
const Centang = () => <svg className="centang2" viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="12" r="10" /><path d="M7 12.4l3.4 3.4 6.6-7.4" /></svg>
// Keadaan penyimpanan yang sebenarnya, dari otak.sinkron: tenang, menyimpan, gagal, atau sedang tanpa internet.
export const Tersimpan = () => {
  const { sinkron: { status, daring }, simpanUlang } = useApp().otak, k = !daring ? 'luring' : status === 'saving' ? 'jalan' : status === 'error' ? 'gagal' : status === 'conflict' ? 'bentrok' : 'ok'
  const [I, t] = { luring: [CloudOff, T`Tanpa internet, disimpan di perangkat dulu`], jalan: [RefreshCw, T`Menyimpan ke akun`], gagal: [TriangleAlert, T`Belum tersimpan ke akun`], bentrok: [TriangleAlert, T`Ada dua versi data`], ok: [CircleCheck, T`Tersimpan di akun`] }[k]
  return <p className={'sinkron ' + k + (k === 'gagal' || k === 'bentrok' ? ' x' : '')} role="status"><i key={k}><I size={16} aria-hidden /></i>{t}{k === 'gagal' && <button type="button" onClick={simpanUlang}>{T`Coba lagi`}</button>}</p>
}
function MenuHP({ tutup }) {
  const { s, hal, go, buka } = useApp()
  return <Sheet judul={T`Semua menu`} onClose={tutup}><div className="menuhp">{MENU.flatMap(m => m[1]).filter(([k]) => tampak(s, k)).map(([k, t, I]) => <button type="button" key={k} className={'f-' + STAGE[k]} aria-current={hal === k ? 'page' : null} onClick={() => go(k)}><I size={22} aria-hidden />{T(t)}</button>)}</div><button type="button" className="tanya" onClick={() => buka('obrolan')}><Oyen gaya="guide" /><span>{T`${<b>{T`Dokter Keuangan`}</b>}Tanya Oyen soal uangmu`}</span></button><Tersimpan /></Sheet>
}
function Notif({ tutup }) {
  const { notif, go, act } = useApp(), { u } = useUang()
  return <Sheet judul={T`Pemberitahuan`} onClose={tutup} aksi={notif.length > 0 && <Tombol jenis="garis" onClick={() => act({ type: 'atur', nilai: { tepis: notif.map(n => n.id) } })}>{T`Tandai semua sudah dibaca`}</Tombol>}>{notif.length ? <ul className="cek tekan">{notif.map(n => <li key={n.id}><button type="button" onClick={() => go(n.ke)}><span><b>{n.judul}</b><small>{n.isi.map(x => typeof x === 'number' ? u(x) : x).join(', ')}</small></span></button></li>)}</ul> : <div className="kosong"><Oyen gaya="cheer" /><b>{T`Semua beres`}</b><p>{T`Tagihan, budget, dan quest yang perlu perhatian akan muncul di sini.`}</p></div>}</Sheet>
}
export function Panggung({ warna, judul, ket, aksi, children }) {
  const { s, act, buka, hal, gelap, notif, otak } = useApp()
  return <section className={'panggung f-' + (warna || STAGE[hal])}><div className="atas">
    <button type="button" className="cari" onClick={() => buka('cari')}><Search size={18} aria-hidden /><span className="lbr">{T`Cari atau ketik transaksi`}</span><span className="smp">{T`Cari`}</span><kbd>{T`Ctrl K`}</kbd></button>
    <button type="button" className="bulat" aria-label={s.set.sembunyi ? T`Tampilkan nominal` : T`Sembunyikan nominal`} aria-pressed={s.set.sembunyi} onClick={() => act({ type: 'set', set: { sembunyi: !s.set.sembunyi } })}>{s.set.sembunyi ? <EyeOff size={20} /> : <Eye size={20} />}</button>
    <button type="button" className="bulat" aria-label={gelap ? T`Pakai tema terang` : T`Pakai tema gelap`} onClick={() => act({ type: 'set', set: { tema: gelap ? 'terang' : 'gelap' } })}>{gelap ? <Sun size={20} /> : <Moon size={20} />}</button>
    <button type="button" className="bulat" aria-label={T`Pemberitahuan, ${notif.length} baru`} onClick={() => buka('notif')}><Bell size={20} />{notif.length > 0 && <i>{notif.length}</i>}</button>
    <button type="button" className="bulat oy" aria-label={T`Tanya Oyen, Dokter Keuangan`} onClick={() => buka('obrolan')}><Oyen gaya="wave" /></button></div>{(!otak.sinkron.daring || otak.sinkron.status === 'error') && <Tersimpan />}
    {judul && <header className="kepala"><div><h1>{judul}</h1>{ket && <p>{ket}</p>}</div>{aksi && <div className="aksi">{aksi}</div>}</header>}{children}</section>
}
