import { T } from './bahasa.js'
import { useState } from 'react'
import { useLebar, useUang } from './ui.jsx'
import { bulan, dari, tgl, uangKini } from './uang.js'

const atap = m => { if (m <= 0) return 40 * uangKini().unit; const p = 10 ** Math.floor(Math.log10(m)); return [1, 1.5, 2, 3, 4, 5, 6, 8, 10].map(k => k * p).find(k => k >= m) }
// Garis akumulasi. data: [{x, a, b}] ; b null untuk hari yang belum terjadi.
export function Garis({ data, nama, tinggi = 230 }) {
  const [ref, w] = useLebar(), [i, setI] = useState(null), { u, U } = useUang()
  const L = 62, R = 12, A = 12, B = 26, ada = data.filter(d => d.a != null), maks = atap(Math.max(uangKini().unit, ...ada.flatMap(d => [d.a, d.b])))
  const X = k => L + (w - L - R) * (data.length > 1 ? k / (data.length - 1) : 0), Y = v => A + (tinggi - A - B) * (1 - v / maks)
  const jalur = k => ada.map((d, j) => `${j ? 'L' : 'M'}${X(j).toFixed(1)},${Y(d[k]).toFixed(1)}`).join('')
  const pilih = e => { const r = ref.current.getBoundingClientRect(); setI(Math.max(0, Math.min(ada.length - 1, Math.round((e.clientX - r.left - L) / (w - L - R) * (data.length - 1))))) }
  const d = i != null && ada[i], akhir = ada.length - 1
  return <div className="grafik" ref={ref} style={{ height: tinggi }} tabIndex={0} role="img" aria-label={T`${nama[0]} ${U(ada[akhir]?.a || 0)}, ${nama[1]} ${U(ada[akhir]?.b || 0)}. Gunakan panah kiri dan kanan untuk melihat per hari.`} onPointerMove={pilih} onPointerDown={pilih} onPointerLeave={() => setI(null)} onBlur={() => setI(null)}
    onKeyDown={e => { const n = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (n) { e.preventDefault(); setI(Math.max(0, Math.min(akhir, (i ?? akhir) + n))) } }}>
    {w > 0 && <svg width={w} height={tinggi} aria-hidden>
      {[0, .5, 1].map(k => <g key={k}><line x1={L} x2={w - R} y1={Y(maks * k)} y2={Y(maks * k)} className="grid" /><text x={L - 8} y={Y(maks * k) + 4} textAnchor="end">{k ? u(maks * k).replace(uangKini().simbol + '\u00a0', '') : 0}</text></g>)}
      {data.map((d, j) => (j % (w < 460 ? 7 : 5) === 0) && <text key={j} x={X(j)} y={tinggi - 6} textAnchor="middle">{dari(d.x).getDate()}</text>)}
      <path d={jalur('a')} className="gm" /><path d={jalur('b')} className="gk" />
      {d && <line x1={X(i)} x2={X(i)} y1={A} y2={tinggi - B} className="silang" />}
      {ada.length > 0 && [['a', 'gm'], ['b', 'gk']].map(([k, c]) => <circle key={k} cx={X(d ? i : akhir)} cy={Y((d || ada[akhir])[k])} r="5" className={'titik ' + c} />)}
    </svg>}
    {d && <div className="tip" style={{ left: Math.max(4, Math.min(w - 186, X(i) + (X(i) > w / 2 ? -190 : 12))) }}><b>{tgl(d.x, true)}</b><span><i className="gm" />{nama[0]}<em>{u(d.a)}</em></span><span><i className="gk" />{nama[1]}<em>{u(d.b)}</em></span></div>}
  </div>
}
// Satu garis dengan bidang di bawahnya. data: [{ket, l, v, rinci}]
export function Kurva({ data, label, tinggi = 210, warna = 'var(--c1)' }) {
  const [ref, w] = useLebar(), [i, setI] = useState(null), { u, U } = useUang(), n = data.length, L = 62, R = 14, A = 14, B = 28, min = Math.min(0, ...data.map(d => d.v)), maks = atap(Math.max(uangKini().unit, ...data.map(d => d.v)))
  const X = k => L + (w - L - R) * (n > 1 ? k / (n - 1) : 0), Y = v => A + (tinggi - A - B) * (1 - (v - min) / (maks - min)), jalur = data.map((d, j) => `${j ? 'L' : 'M'}${X(j).toFixed(1)},${Y(d.v).toFixed(1)}`).join(''), k = i ?? n - 1
  const pilih = e => { const r = ref.current.getBoundingClientRect(); setI(Math.max(0, Math.min(n - 1, Math.round((e.clientX - r.left - L) / (w - L - R) * (n - 1))))) }
  return <div className="grafik" ref={ref} style={{ height: tinggi }} tabIndex={0} role="img" aria-label={T`${label}: ${data.map(d => `${d.ket} ${U(d.v)}`).join(', ')}`} onPointerMove={pilih} onPointerDown={pilih} onPointerLeave={() => setI(null)} onBlur={() => setI(null)}
    onKeyDown={e => { const g = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (g) { e.preventDefault(); setI(Math.max(0, Math.min(n - 1, k + g))) } }}>
    {w > 0 && <svg width={w} height={tinggi} aria-hidden>{[0, .5, 1].map(q => <g key={q}><line x1={L} x2={w - R} y1={Y(min + (maks - min) * q)} y2={Y(min + (maks - min) * q)} className="grid" /><text x={L - 8} y={Y(min + (maks - min) * q) + 4} textAnchor="end">{min + (maks - min) * q ? u(min + (maks - min) * q).replace(uangKini().simbol + '\u00a0', '') : 0}</text></g>)}
      {data.map((d, j) => <text key={j} x={X(j)} y={tinggi - 8} textAnchor={j === n - 1 ? 'end' : 'middle'}>{d.l}</text>)}<path d={`${jalur}L${X(n - 1)},${Y(min)}L${X(0)},${Y(min)}Z`} style={{ fill: warna, opacity: .14 }} /><path d={jalur} style={{ fill: 'none', stroke: warna, strokeWidth: 2.5, strokeLinejoin: 'round' }} />
      {i != null && <line x1={X(i)} x2={X(i)} y1={A} y2={tinggi - B} className="silang" />}<circle cx={X(k)} cy={Y(data[k].v)} r="5.5" className="titik" style={{ fill: warna }} /></svg>}
    {i != null && <div className="tip" style={{ left: Math.max(4, Math.min(w - 186, X(i) + (X(i) > w / 2 ? -190 : 12))) }}><b>{data[i].ket}</b>{(data[i].rinci || [[label, data[i].v]]).map(([a, b]) => <span key={a}>{a}<em>{u(b)}</em></span>)}</div>}</div>
}
export const Percik = ({ data, warna = 'currentColor' }) => { const a = Math.min(...data), z = Math.max(...data), Y = v => 26 - (z > a ? (v - a) / (z - a) : .5) * 22; return <svg className="percik" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden><path d={data.map((v, i) => `${i ? 'L' : 'M'}${i / Math.max(1, data.length - 1) * 100},${Y(v).toFixed(1)}`).join('')} vectorEffect="non-scaling-stroke" style={{ stroke: warna }} /></svg> }
// Batangnya tipis di HP, jadi grafik bisa disusuri dengan jari.
const susur = (n, setI) => e => { if (e.pointerType === 'mouse') return; const r = e.currentTarget.getBoundingClientRect(); setI(Math.max(0, Math.min(n - 1, Math.floor((e.clientX - r.left) / r.width * n)))) }
// Batang berdampingan. data: [{l, a, b, ket}]
export function Batang({ data, nama, tinggi = 240, onPilih }) {
  const { u } = useUang(), [i, setI] = useState(null), maks = Math.max(1, ...data.flatMap(d => [d.a, d.b])), tiap = Math.ceil(data.length / 12)
  return <div className="batang" style={{ height: tinggi }} onPointerMove={susur(data.length, setI)} onPointerLeave={() => setI(null)}>{data.map((d, j) => <button type="button" key={j} aria-label={`${d.ket}: ${nama[0]} ${u(d.a)}, ${nama[1]} ${u(d.b)}`} onPointerEnter={() => setI(j)} onFocus={() => setI(j)} onBlur={() => setI(null)} onClick={() => onPilih?.(d)}>
    <span><i className="gm" style={{ height: d.a / maks * 100 + '%' }} /><i className="gk" style={{ height: d.b / maks * 100 + '%' }} /></span><small>{j % tiap === 0 ? d.l : ''}</small>
    {i === j && <div className={'tip' + (j > data.length / 2 ? ' kiri' : '')}><b>{d.ket}</b><span><i className="gm" />{nama[0]}<em>{u(d.a)}</em></span><span><i className="gk" />{nama[1]}<em>{u(d.b)}</em></span></div>}</button>)}</div>
}
// Jejak belanja harian di bidang warna.
export function Jejak({ hari, nilai, kini, onPilih, pilihan }) {
  const { u } = useUang(), [i, setI] = useState(null), maks = Math.max(1, ...hari.map(h => nilai[h] || 0)), k = i ?? Math.max(0, hari.indexOf(pilihan || kini)), h = hari[k]
  return <div className="jejak"><p>{h === kini ? T`Hari ini` : tgl(h, true)}: <b>{h > kini ? T`belum terjadi` : nilai[h] ? T`belanja ${u(nilai[h])}` : T`tanpa belanja`}</b></p>
    <div onPointerMove={susur(hari.length, setI)} onPointerLeave={() => setI(null)}>{hari.map((h, j) => <button type="button" key={h} disabled={h > kini} aria-label={T`${tgl(h, true)}, belanja ${u(nilai[h] || 0)}`} className={(h === kini ? 'kini' : '') + (h === pilihan ? ' pilih' : '') + (i === j ? ' sentuh' : '')} onPointerEnter={() => setI(j)} onFocus={() => setI(j)} onBlur={() => setI(null)} onClick={() => onPilih(h)}><i style={{ height: nilai[h] ? Math.max(9, nilai[h] / maks * 100) + '%' : 4 }} /></button>)}</div>
    <footer><small>{dari(hari[0]).getDate()} {bulan(dari(hari[0]).getMonth()).slice(0, 3)}</small><small>{dari(hari.at(-1)).getDate()} {bulan(dari(hari.at(-1)).getMonth()).slice(0, 3)}</small></footer></div>
}
