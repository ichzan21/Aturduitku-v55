import { T } from './bahasa.js'
import { useRef, useState } from 'react'
import { Nfc } from 'lucide-react'
import { Logo, Uang, merekDari, useApp, useUang } from './ui.jsx'

// Warna kartu mengikuti identitas bank: [terang, gelap, aksen, tulisan gelap].
export const RUPA = {
  bca: ['#0a5fb4', '#062f66', '#6fb7ff'], mandiri: ['#0b4a8f', '#04264f', '#f2b632'], bri: ['#0a5aa8', '#062c5c', '#7fc0ff'], bni: ['#00707c', '#003e46', '#f47a48'], bsi: ['#007d77', '#004542', '#f2b84b'],
  'bank-jago': ['#ffbe52', '#f29a24', '#ffffff', 1], seabank: ['#c84705', '#7d2700', '#ffb98a'], jenius: ['#007aa3', '#00445c', '#7fe0ff'], 'cimb-niaga': ['#b3121d', '#5e0710', '#ff9aa0'],
  gopay: ['#007b94', '#004858', '#6fe3f7'], ovo: ['#5a3aa8', '#2f1a66', '#c3aaff'], dana: ['#0f6cc8', '#083f7d', '#8cc9ff'], shopeepay: ['#c93b1a', '#7d1e08', '#ffb29c'], linkaja: ['#c81e19', '#6e0a0a', '#ffaaa5'] }
export const rupa = d => { const m = !d.polos && RUPA[merekDari(d)]; return m ? { className: 'kartu merk' + (m[3] ? ' tua' : ''), style: { '--k1': m[0], '--k2': m[1], '--k3': m[2] } } : { className: 'kartu f-' + d.warna, style: {} } }
export const Muka = ({ d, penuh }) => <><div><Logo d={d} size={penuh ? 40 : 34} />{d.nama}{penuh ? <small>{d.no ? '•••• ' + d.no : T(d.tipe)}</small> : <><small>{d.no && '•• ' + d.no}</small><b><Uang n={d.saldo} /></b></>}</div>
  {penuh && <>{d.tipe !== 'Tunai' && <span className="cip" aria-hidden><i /><Nfc size={22} /></span>}<p><small>{T`Saldo`}</small><b><Uang n={d.saldo} gema /></b></p></>}</>

// Tumpukan kartu: yang dipilih terangkat keluar, lalu turun paling depan.
export function Tumpukan({ jarak, maks = 9, penuh, onDepan, seret, kelas = '' }) {
  const { s, act } = useApp(), { U } = useUang(), n = s.dompet.length, aktif = Math.max(0, s.dompet.findIndex(d => d.id === s.aktif)), [lama, setLama] = useState(null), tarik = useRef(null), baru = useRef(false)
  const pilih = i => { if (i === aktif) return; setLama(aktif); act({ type: 'atur', nilai: { aktif: s.dompet[i].id } }) }
  const tampil = s.dompet.map((d, i) => ({ d, i, u: (i - aktif + n) % n })).filter(k => k.u < maks), jml = tampil.length
  // Geser kartu depan ke samping untuk berganti dompet (Home). Di halaman Dompet kartu depan diseret untuk transfer.
  const usap = !seret && n > 1 ? {
    onPointerDown: e => { tarik.current = { x: e.clientX, el: e.currentTarget }; baru.current = false },
    onPointerMove: e => { const t = tarik.current; if (!t) return; const dx = e.clientX - t.x; if (Math.abs(dx) > 6) { baru.current = true; t.el.style.transform = `translateX(${dx}px) rotate(${dx / 28}deg)`; t.el.style.transition = 'none' } },
    onPointerUp: e => lepas(e.clientX), onPointerLeave: e => lepas(e.clientX), onPointerCancel: () => lepas(null) } : {}
  const lepas = x => { const t = tarik.current; if (!t) return; tarik.current = null; t.el.style.transform = t.el.style.transition = ''; const dx = x == null ? 0 : x - t.x; if (Math.abs(dx) > 45) pilih((aktif + (dx < 0 ? 1 : -1) + n) % n) }
  if (!n) return null
  return <div className={'tumpukan ' + kelas} style={{ '--n': jml, '--jarak': jarak + 'px' }}>{tampil.map(({ d, i, u }) => { const m = rupa(d), depan = u === 0, gerak = lama == null || lama === aktif ? '' : depan ? ' angkat' : i === lama ? ' mundur' : ''
    return <button type="button" key={d.id} data-tujuan={seret ? d.id : undefined} className={m.className + (penuh ? ' muka' : '') + (depan ? ' depan' : '') + gerak} aria-pressed={depan} aria-label={T`${d.nama}, saldo ${U(d.saldo)}`} style={{ ...m.style, zIndex: 9 - u, '--zl': lama == null ? 9 - u : 9 - (i - lama + n) % n, top: (jml - 1 - u) * jarak }}
      {...(depan ? (seret ? seret(d.id) : usap) : {})} onClick={() => { if (baru.current) return void (baru.current = false); depan ? onDepan(d) : pilih(i) }}><Muka d={d} penuh={penuh && depan} /></button> })}</div>
}
