import { T } from './bahasa.js'
import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, BadgeCheck, Banknote, BookOpen, Bus, Car, ChevronLeft, ChevronRight, CreditCard, Delete, Film, Gift, HandCoins, HeartPulse, House, Landmark, Laptop, Mail, Pencil, PiggyBank, Plane, Receipt, Scale, Shapes, Shield, ShoppingBag, Smartphone, Sparkles, Star, Trash2, TrendingUp, Utensils, Wallet, X } from 'lucide-react'
import { angka, bulan, dari, geserBulan, hariKe, hitung, iso, namaBulan, periodeKini, rp, singkat, geser, tempel, tgl, uangKini } from './uang.js'
import { label } from './buku.js'
import { Geser } from './gerak.jsx'
import cheer from './assets/mascot-cheer.webp'
import guide from './assets/mascot-guide.webp'
import save from './assets/mascot-save.webp'
import think from './assets/mascot-think.webp'
import wave from './assets/mascot-wave.webp'

export const OYEN = { cheer, guide, save, think, wave }
export const Oyen = ({ gaya = 'wave', ...p }) => <img src={OYEN[gaya]} alt="" draggable="false" {...p} />
export const IKON = { makan: Utensils, mobil: Car, tagihan: Receipt, sehat: HeartPulse, belanja: ShoppingBag, hiburan: Film, buku: BookOpen, investasi: TrendingUp, lain: Shapes, pesawat: Plane, perisai: Shield, laptop: Laptop, dompet: Wallet, celengan: PiggyBank, rumah: House, hadiah: Gift, bus: Bus, hp: Smartphone, bintang: Star }
// Warna bidang tiap ikon kategori, sama di semua halaman.
export const RONA = { makan: 'mango', mobil: 'sky', tagihan: 'lilac', sehat: 'coral', belanja: 'pink', hiburan: 'oren', buku: 'mint', investasi: 'mint', pesawat: 'sky', perisai: 'mint', laptop: 'lilac', dompet: 'oren', celengan: 'pink', rumah: 'mango', hadiah: 'coral', bus: 'sky', hp: 'lilac', bintang: 'mango' }
export const rona = n => 'f-' + (RONA[n] || 'abu')
export const Ikon = ({ n, size = 20 }) => { const I = IKON[n]; return I || !n || /^[\w-]+$/.test(n) ? ((I) => <I size={size} aria-hidden />)(I || Shapes) : <span className="emo" style={{ fontSize: size * .95 }} aria-hidden>{n}</span> }

const logo = Object.fromEntries(Object.entries(import.meta.glob('./assets/logo/*.webp', { eager: true, import: 'default' })).map(([k, v]) => [k.split('/').pop().slice(0, -5), v]))
export const MEREK = { bca: 'BCA', mandiri: 'Mandiri', bri: 'BRI', bni: 'BNI', bsi: 'BSI', 'bank-jago': 'Jago', seabank: 'SeaBank', jenius: 'Jenius', 'cimb-niaga': 'CIMB Niaga', gopay: 'GoPay', ovo: 'OVO', dana: 'DANA', shopeepay: 'ShopeePay', linkaja: 'LinkAja' }
export const merekDari = d => { const n = d.nama.toLowerCase().replace(/\s/g, ''); return d.tipe === 'Tunai' ? undefined : Object.keys(MEREK).find(k => n.includes(MEREK[k].toLowerCase().replace(/\s/g, ''))) }
export const Logo = ({ d, size = 34 }) => {
  const k = merekDari(d)
  const I = d.tipe === 'Tunai' ? Banknote : d.tipe === 'Bank' ? Landmark : CreditCard
  return <span className="logo" style={{ width: size, height: size }}>{k ? <img src={logo[k]} alt="" /> : <I size={size * .55} aria-hidden />}</span>
}

export const Ctx = createContext(null)
export const useApp = () => useContext(Ctx)
export const useUang = () => { const { s } = useApp(); const h = s.set.sembunyi; return { D: n => <Duit>{h ? uangKini().simbol + '\u00a0••••••' : rp(n)}</Duit>, U: n => h ? uangKini().simbol + '\u00a0••••••' : rp(n), u: n => h ? '••••' : singkat(n), h } }
export const diam = () => matchMedia('(prefers-reduced-motion:reduce)').matches

// Simbol dan sen ditulis lebih kecil, supaya angka utamanya mudah dibandingkan.
export const Duit = ({ children }) => {
  const m = uangKini(), [, tanda, simbol, isi, sen] = String(children).match(/^([+−]?)([^\d•]*?\u00a0)?([\s\S]*?)([.,]\d{2})?$/) || []
  return <>{tanda}{simbol && <data className="sb" value="">{simbol}</data>}{isi}{sen && (m.digit ? <data className="sb" value="">{sen}</data> : sen)}</>
}
export function Uang({ n, tanda, gema, ...p }) {
  const { U, u, h } = useUang(), [v, setV] = useState(n), kini = useRef(n), [g, setG] = useState(null)
  useEffect(() => {
    const a = kini.current; if (a === n) return
    if (diam() || document.hidden) { kini.current = n; setV(n); return }
    if (gema) setG({ d: n - a, k: Math.random() })
    let f; const t0 = performance.now()
    const jalan = t => { const k = Math.min(1, (t - t0) / 550), e = 1 - (1 - k) ** 4; kini.current = k === 1 ? n : a + (n - a) * e; setV(kini.current); if (k < 1) f = requestAnimationFrame(jalan) }
    f = requestAnimationFrame(jalan); return () => { cancelAnimationFrame(f); kini.current = n }
  }, [n])
  return <span className="uang" {...p}>{tanda && n > 0 ? '+' : ''}<Duit>{U(v)}</Duit>{g && !h && <data className={'gema ' + (g.d > 0 ? 'naik' : 'turun')} value="" aria-hidden key={g.k} onAnimationEnd={() => setG(null)}>{g.d > 0 ? '+' : '−'}{u(Math.abs(g.d))}</data>}</span>
}

const sempit = () => matchMedia('(max-width:820px)').matches
export function Sheet({ judul, onClose, children, lebar, aksi, kelas = "", kunci }) {
  const ref = useRef(), id = useId(), tarik = useRef(null)
  useEffect(() => { const d = ref.current, balik = document.activeElement; d.showModal(); document.documentElement.classList.add('kunci'); return () => { document.documentElement.classList.remove('kunci'); balik?.focus?.({ preventScroll: true }) } }, [])
  const pergi = () => { if (kunci) return; const d = ref.current; if (diam() || !d) return onClose(); if (d.classList.contains('pergi')) return; d.classList.add('pergi'); setTimeout(onClose, 170) }
  // Di HP, lembar bisa ditarik ke bawah lewat kepalanya untuk menutup.
  const kepala = { onPointerDown: e => { if (!kunci && sempit() && !e.target.closest('button')) { tarik.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId) } }, onPointerMove: e => { if (tarik.current != null) { ref.current.style.translate = `0 ${Math.max(0, e.clientY - tarik.current)}px`; ref.current.style.transition = 'none' } }, onPointerUp: e => { if (tarik.current == null) return; const y = e.clientY - tarik.current; tarik.current = null; ref.current.style.transition = ''; if (y > 90) pergi(); else ref.current.style.translate = '' }, onPointerCancel: () => { tarik.current = null; ref.current.style.translate = '' } }
  return <dialog ref={ref} className={"sheet " + kelas} aria-labelledby={id} style={lebar ? { '--lebar': lebar + 'px' } : null} onCancel={e => { e.preventDefault(); pergi() }} onMouseDown={e => e.target === ref.current && pergi()}>
    <div className="isi"><header {...kepala}><h2 id={id}>{judul}</h2>{!kunci && <button type="button" className="bulat" aria-label={T`Tutup`} onClick={pergi}><X size={20} /></button>}</header>
      <div className="badan">{children}</div>{aksi && <footer>{aksi}</footer>}</div>
  </dialog>
}
export const Tombol = ({ jenis = 'utama', ...p }) => <button type="button" className={'btn ' + jenis} {...p} />
export const Pilih = ({ label, opsi, nilai, onPilih, kecil }) => { const id = useId(); return <div className={'seg' + (kecil ? ' kecil' : '')} role="radiogroup" aria-label={label}>
  {opsi.map(([k, t]) => <button type="button" role="radio" aria-checked={nilai === k} key={k} onClick={() => onPilih(k)}>{nilai === k && <Geser id={id} />}{t}</button>)}</div> }
export const Chip = ({ aktif, children, ...p }) => <button type="button" className="chip" aria-pressed={!!aktif} {...p}>{children}</button>
export const Isian = ({ label, ket, children }) => <label className="isian"><span>{label}</span>{children}{ket && <small>{ket}</small>}</label>
export const Kelompok = ({ label, children }) => <div className="isian" role="group" aria-label={label}><span>{label}</span>{children}</div>
export const Saklar = ({ label, ket, on, onUbah }) => <button type="button" className="saklar" role="switch" aria-checked={on} onClick={() => onUbah(!on)}><span><b>{label}</b><small>{ket}</small></span><i /></button>
export const Bar = ({ n, warna = 'var(--brand)', tipis, children }) => <div className={'bar' + (tipis ? ' tipis' : '')}><i style={{ width: `${Math.max(0, Math.min(100, n || 0))}%`, background: warna }} />{children}</div>
export const Kosong = ({ judul, children, gaya = 'think', kecil }) => <div className={'kosong' + (kecil ? ' kecil' : '')}><Oyen gaya={gaya} /><b>{judul}</b><p>{children}</p></div>
export const Judul = ({ children, aksi }) => <div className="judul"><h2>{children}</h2>{aksi}</div>
// Bagian halaman berbentuk map berkas: judulnya jadi tab, warnanya mengikuti menu yang memilikinya.
export const Laci = ({ judul, aksi, warna, className = '', children, ...p }) => <section className={`folder ${warna ? 'f-' + warna : ''} ${className}`} {...p}><header><h2>{judul}</h2>{aksi}</header><div className="map">{children}</div></section>

// Nominal dengan pemisah ribuan dan operator hitung. onUbah menerima angka, atau null bila hitungannya belum sah.
const tulis = n => n ? angka(n, Number.isInteger(n) ? 0 : undefined) : ''
const rapi = v => { const m = uangKini(); return v.replace(/[^\d.,+\-*/×÷−]/g, '').replace(/-/g, '−').replace(/\*/g, '×').replace(/\//g, '÷').replace(/[\d.,]+/g, d => {
  if (!m.digit) { const x = d.replace(/\D/g, ''); return x ? angka(Number(x.slice(0, 13)), 0) : '' }
  // Koma atau titik di ujung selalu berarti "mulai menulis sen", apa pun papan ketiknya.
  const t = (/[.,]$/.test(d) ? d.slice(0, -1).replaceAll(m.ribu, '') + m.desimal : d.replaceAll(m.ribu, '')), [b, ...p] = t.split(m.desimal)
  return angka(Number(b.replace(/\D/g, '').slice(0, 13)), 0) + (p.length ? m.desimal + p.join('').replace(/\D/g, '').slice(0, m.digit) : '')
}) }
export function Nominal({ nilai, onUbah, tuts, id, autoFocus, label = T`Nominal` }) {
  const m = uangKini(), [t, setT] = useState(tulis(nilai)), ref = useRef(), kursor = useRef(null), akhir = useRef(nilai || 0)
  useEffect(() => { if (nilai !== akhir.current && nilai != null) { akhir.current = nilai; setT(tulis(nilai)) } }, [nilai])
  useLayoutEffect(() => { if (kursor.current == null) return; let n = kursor.current, i = 0; while (n && i < t.length) { if (t[i] !== m.ribu) n--; i++ } ref.current.setSelectionRange(i, i); kursor.current = null }, [t])
  const pasang = v => { const r = rapi(v); setT(r); const h = r ? hitung(r) : 0; akhir.current = h; onUbah(h) }
  const op = /[+−×÷]/.test(t), hasil = op ? hitung(t) : null
  const tekan = k => {
    if (k === 'C') return pasang('')
    if (k === '⌫') return pasang(t.slice(0, -1))
    if (k === '=') return hasil != null && pasang(tulis(hasil))
    if (/[+−×÷]/.test(k)) return t && pasang(t.replace(/[+−×÷]$/, '') + k)
    pasang(t + k)
  }
  const sentuh = tuts && matchMedia('(pointer:coarse)').matches
  return <div className={'nominal' + (tuts ? ' besar' : '') + (op ? ' hitung' : '')}>
    <div className="layar"><span>{m.simbol}</span><input id={id} ref={ref} aria-label={label} inputMode={sentuh ? 'none' : 'decimal'} autoComplete="off" autoFocus={autoFocus} placeholder="0" value={t} style={tuts ? { fontSize: t.length > 11 ? 26 : t.length > 8 ? 34 : 42 } : null}
      onChange={e => { const v = e.target.value; if (v.length > t.length + 1) return pasang(tempel(v)); kursor.current = v.slice(0, e.target.selectionStart).replaceAll(m.ribu, '').length; pasang(v) }} /></div>
    {op && <small role="status">{hasil == null ? T`Lengkapi hitungannya` : '= ' + rp(hasil)}</small>}
    {tuts && <div className="tuts">{['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', m.digit ? m.desimal : '000', '⌫', '+'].map(k => <button type="button" key={k} className={/[+−×÷]/.test(k) ? 'op' : ''} aria-label={{ '⌫': T`Hapus satu angka`, '÷': T`Bagi`, '×': T`Kali`, '−': T`Kurang`, '+': T`Tambah`, [m.desimal]: T`Koma desimal` }[k]} onClick={() => tekan(k)}>{k === '⌫' ? <Delete size={20} /> : k}</button>)}</div>}
  </div>
}

export function Kalender({ nilai, onPilih, maks }) {
  const [ym, setYm] = useState((nilai || iso()).slice(0, 7)), [y, m] = ym.split('-').map(Number), awal = new Date(y, m - 1, 1).getDay(), n = new Date(y, m, 0).getDate()
  return <div className="kal"><div className="nav"><button type="button" className="bulat" aria-label={T`Bulan sebelumnya`} onClick={() => setYm(geserBulan(ym, -1))}><ChevronLeft size={18} /></button><b>{namaBulan(ym)}</b><button type="button" className="bulat" aria-label={T`Bulan berikutnya`} onClick={() => setYm(geserBulan(ym, 1))}><ChevronRight size={18} /></button></div>
    <div className="hari">{[0, 1, 2, 3, 4, 5, 6].map(i => hariKe(i).slice(0, 3)).map(h => <small key={h}>{h}</small>)}{Array.from({ length: awal }, (_, i) => <i key={'k' + i} />)}
      {Array.from({ length: n }, (_, i) => { const d = `${ym}-${String(i + 1).padStart(2, '0')}`; return <button type="button" key={d} disabled={maks && d > maks} aria-label={tgl(d, true)} aria-pressed={d === nilai} className={d === iso() ? 'kini' : ''} onClick={() => onPilih(d)}>{i + 1}</button> })}</div></div>
}
export function Tanggal({ nilai, onUbah, tempo, kosong }) {
  const [buka, setBuka] = useState(false), k = iso()
  const cepat = tempo ? [[geser(k, 7), T`7 hari lagi`], [geser(k, 30), T`30 hari lagi`]] : [[k, T`Hari ini`], [geser(k, -1), T`Kemarin`]]
  const lain = !cepat.some(c => c[0] === nilai)
  return <><div className="chips">{kosong && <Chip aktif={!nilai} onClick={() => { onUbah(''); setBuka(false) }}>{kosong}</Chip>}{cepat.map(([v, t]) => <Chip key={v} aktif={v === nilai} onClick={() => { onUbah(v); setBuka(false) }}>{t}</Chip>)}<Chip aktif={lain && nilai} aria-expanded={buka} onClick={() => setBuka(!buka)}>{lain && nilai ? `${dari(nilai).getDate()} ${bulan(dari(nilai).getMonth())} ${dari(nilai).getFullYear()}` : T`Tanggal lain`}</Chip></div>
    {buka && <Kalender nilai={nilai} maks={tempo ? null : k} onPilih={v => { onUbah(v); setBuka(false) }} />}</>
}
export const PilihDompet = ({ nilai, onUbah, kecuali, label = T`Dompet` }) => { const { s, buka } = useApp(), { u } = useUang(); return <div className="chips" role="group" aria-label={label}>{!s.dompet.length && <Chip onClick={() => buka('dompet')}>{T`Tambah dompet dulu`}</Chip>}{s.dompet.filter(d => d.id !== kecuali).map(d => <Chip key={d.id} aktif={d.id === nilai} onClick={() => onUbah(d.id)}><Logo d={d} size={24} />{d.nama}<small>{u(d.saldo)}</small></Chip>)}</div> }
export const PilihIkon = ({ nilai, onUbah }) => <div className="ikons">{Object.keys(IKON).map(k => <button type="button" key={k} aria-label={T`Ikon ` + k} aria-pressed={k === nilai} onClick={() => onUbah(k)}><Ikon n={k} /></button>)}</div>

// Nilai <select> selalu tulisan, sedangkan id di data bisa angka. Dicari lagi supaya jenisnya tetap sama.
export const pilihId = (a, v) => a.find(x => String(x.id) === String(v))?.id ?? null

const TIPE = { in: ArrowDownLeft, tf: ArrowLeftRight, tik: ArrowLeftRight, tim: ArrowLeftRight, nabung: PiggyBank, inves: TrendingUp, pakai: PiggyBank, isi: Mail, balik: Mail, koreksi: Scale, pinjam: HandCoins, kembali: HandCoins, kembaligoal: HandCoins }
export const arahTx = t => ['in', 'kembali'].includes(t.tipe) || (t.tipe === 'koreksi' && t.jml > 0) ? 'in' : ['out', 'koreksi', 'pinjam', 'inves'].includes(t.tipe) ? 'out' : 'pindah'
// Nama kategori sebuah transaksi. Kategori budget diambil dari bulan transaksinya, karena tiap bulan bisa berbeda.
export const kategoriTx = (s, t) => { const k = t.kat == null ? null : s.kat.find(x => x.id === t.kat) || s.katUntuk?.(periodeKini(s.set.mulai, t.tgl)).find(x => x.id === t.kat); return { ikon: k?.ikon, nama: k && (!t.namaKat || t.namaKat === k.nama) ? T(k.nama) : t.namaKat ? T(t.namaKat) : t.utang ? T`Bayar utang` : T`Di luar budget` } }
export const rinci = (s, t) => {
  const d = s.dompet.find(x => x.id === t.dompet)?.nama || T`Dompet terhapus`, k = kategoriTx(s, t)
  const a = s.amplop.find(x => x.id === t.amplop)?.nama || T`Amplop`, g = s.goals.find(x => x.id === t.goal)?.nama || T`Goal`
  return { ikon: k.ikon, sub: { in: t.namaKat ? `${d}, ${T(t.namaKat)}` : T`Masuk ke ${d}`, out: `${t.amplop ? T`Amplop ${a}` : d}, ${t.sub || k.nama}`, tf: `${T`${d} ke ${s.dompet.find(x => x.id === t.ke)?.nama || T`dompet terhapus`}`}${t.biaya && !s.set.sembunyi ? T`, biaya ${rp(t.biaya)}` : ''}`, nabung: T`${d} ke ${g}`, pakai: T`Dana goal ${g}`, inves: T`${d}, investasi`, isi: T`${d} ke amplop ${a}`, balik: T`Amplop ${a} ke ${d}`, koreksi: T`Penyesuaian saldo ${d}`, pinjam: T`Dipinjamkan dari ${d}`, kembali: T`Kembali ke ${d}`, kembaligoal: T`Kembali ke ${g}`, tik: T`Keluar dari ${d}, transfer sendiri`, tim: T`Masuk ke ${d}, transfer sendiri` }[t.tipe] || d }
}
export function Baris({ t, tanggal }) {
  const { s, buka, tanya, act } = useApp(), { U, D } = useUang(), r = rinci(s, t), I = TIPE[t.tipe] || ArrowUpRight, [x, setX] = useState(0), tarik = useRef(null), telan = useRef(false), ref = useRef()
  const arah = arahTx(t), L = t.kunci ? 76 : 152
  // Baris yang terbuka menutup sendiri saat pengguna menyentuh tempat lain.
  useEffect(() => { if (x !== -L) return; const f = e => ref.current?.contains(e.target) || setX(0); addEventListener('pointerdown', f, true); return () => removeEventListener('pointerdown', f, true) }, [x])
  const usap = { onPointerDown: e => { telan.current = false; if (e.pointerType !== 'mouse') tarik.current = { x: e.clientX, y: e.clientY, dasar: x } },
    onPointerMove: e => { const g = tarik.current; if (!g) return; const dx = e.clientX - g.x; if (!g.jalan) { if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(e.clientY - g.y)) return; g.jalan = true; telan.current = true; e.currentTarget.setPointerCapture(e.pointerId) } setX(Math.max(-L, Math.min(0, g.dasar + dx))) },
    onPointerUp: () => { if (tarik.current?.jalan) setX(v => v < -L / 2.4 ? -L : 0); tarik.current = null }, onPointerCancel: () => { if (tarik.current?.jalan) setX(0); tarik.current = null } }
  const hapus = () => tanya({ judul: T`Hapus ${t.ket || T`Tanpa nama`}?`, isi: T`${U(Math.abs(t.jml))} dikembalikan ke posisi semula. Kamu masih bisa mengurungkannya sesaat setelah dihapus.`, ya: T`Hapus`, aksi: () => act({ type: 'hapus', id: t.id }, T`${t.ket || T`Tanpa nama`} dihapus`) })
  return <div className={'usap' + (x ? ' buka' : '')} ref={ref}>{x < 0 && <div><button type="button" onClick={() => buka('tx', { edit: t })}><Pencil size={18} aria-hidden />{t.ubah === false ? T`Lihat` : T`Ubah`}</button>{!t.kunci && <button type="button" className="hps" onClick={hapus}><Trash2 size={18} aria-hidden />{T`Hapus`}</button>}</div>}
    <button type="button" className={'trx ' + arah} style={x ? { transform: `translateX(${x}px)`, transition: tarik.current ? 'none' : undefined } : undefined} {...usap} onClick={() => { if (telan.current) return void (telan.current = false); x ? setX(0) : buka('tx', { edit: t }) }}><span className={'ik ' + (t.tipe === 'out' && r.ikon ? rona(r.ikon) : arah === 'in' ? 'f-mint' : 'f-abu')}>{t.tipe === 'out' && r.ikon ? <Ikon n={r.ikon} /> : <I size={20} aria-hidden />}</span><span className="nm"><b>{t.ket || T`Tanpa nama`}</b><small>{tanggal && tgl(t.tgl) + ' · '}{r.sub}</small></span><b className="jm">{arah === 'in' ? '+' : arah === 'out' ? '−' : ''}{D(Math.abs(t.jml))}</b></button></div>
}

// Seret-lepas berbasis pointer, jadi sama di sentuhan dan tetikus. Tujuan ditandai data-tujuan.
export function useSeret(onLepas) {
  const cb = useRef(); cb.current = onLepas
  return isi => ({
    onPointerDown: e => {
      if (e.button) return
      const el = e.currentTarget, x0 = e.clientX, y0 = e.clientY, r = el.getBoundingClientRect(); let g, tuju
      const gerak = v => {
        if (!g) { if (Math.hypot(v.clientX - x0, v.clientY - y0) < 7) return; g = el.cloneNode(true); g.className += ' hantu'; Object.assign(g.style, { width: r.width + 'px', height: r.height + 'px', left: r.left + 'px', top: r.top + 'px' }); document.body.append(g); document.body.classList.add('menyeret') }
        g.style.transform = `translate(${v.clientX - x0}px,${v.clientY - y0}px) rotate(-3deg) scale(1.04)`
        const t = document.elementFromPoint(v.clientX, v.clientY)?.closest('[data-tujuan]')
        if (t !== tuju) { tuju?.classList.remove('siap'); tuju = t && t !== el ? t : null; tuju?.classList.add('siap') }
      }
      const henti = v => {
        removeEventListener('pointermove', gerak); removeEventListener('pointerup', henti); removeEventListener('pointercancel', henti)
        if (!g) return
        g.remove(); document.body.classList.remove('menyeret'); tuju?.classList.remove('siap')
        const telan = c => { c.stopPropagation(); c.preventDefault() }; addEventListener('click', telan, true); setTimeout(() => removeEventListener('click', telan, true), 0)
        if (tuju && v.type === 'pointerup') cb.current(isi, tuju.dataset.tujuan)
      }
      addEventListener('pointermove', gerak); addEventListener('pointerup', henti); addEventListener('pointercancel', henti)
    }
  })
}
export const useLebar = () => { const ref = useRef(), [w, setW] = useState(0); useLayoutEffect(() => { const ro = new ResizeObserver(([e]) => setW(e.contentRect.width)); ro.observe(ref.current); return () => ro.disconnect() }, []); return [ref, w] }
export { ArrowDownLeft, ArrowUpRight, ArrowLeftRight, BadgeCheck, Sparkles, X, ChevronLeft, ChevronRight }

// Skor baru berarti kalau sudah ada catatan. Akun kosong tidak dinilai.
export const Skor = ({ rinci }) => {
  const { r } = useApp()
  return !r.tx.length ? <p>{T`Skormu muncul setelah ada catatan bulan ini.`}</p> : <><p className="angka">{r.skor}<small>{T` dari 100, ${label(r.skor).toLowerCase()}`}</small></p>{r.bagian.map(b => <div className="brs" key={b.nama}><span>{b.nama}<b>{b.nilai}</b></span><Bar tipis n={b.nilai} />{rinci && <small>{b.ket}</small>}</div>)}</>
}
