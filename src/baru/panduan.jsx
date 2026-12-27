// Daftar langkah mulai di Home. Satu langkah terbuka pada satu waktu, sisanya tinggal judulnya.
import { T } from './bahasa.js'
import { ArrowRight, Check } from 'lucide-react'
import { Laci, Oyen, Tombol, useApp } from './ui.jsx'

export const jalankanAksi = ({ go, buka }, a) => a.hal ? go(a.hal) : buka(a.lembar, a.isi)
export const mulaiPanduan = { type: 'atur', nilai: { panduan: { mulai: true, tutup: false, lewat: [] } } }
export function Panduan({ p }) {
  const app = useApp(), { s, act } = app, atur = v => act({ type: 'atur', nilai: { panduan: v } }), n = p.langkah.length
  return <Laci className="panduan" warna="mango" judul={<>{T`Panduan mulai`}</>} aksi={p.kini && <button type="button" className="tautan" onClick={() => act({ type: 'atur', nilai: { panduan: { tutup: true } } }, T`Panduan ditutup. Bisa dibuka lagi dari Setting.`)}>{T`Tutup panduan`}</button>}>
    <div className="pdatas"><Oyen gaya={p.kini ? 'guide' : 'cheer'} key={p.kini ? 1 : 0} /><div><b>{p.kini ? T`${p.beres} dari ${n} langkah beres` : T`Semua siap, tinggal dipakai`}</b><p>{p.kini ? T`Kerjakan satu per satu. Yang belum perlu boleh dilewati.` : T`Catat tiap kali keluar uang, dan cek jatah harianmu di Home.`}</p></div></div>
    <div className="garis3" role="img" aria-label={T`${p.beres} dari ${n} langkah beres`}>{p.langkah.map((x, i) => <i key={x.k} className={i < p.beres ? 'ok' : ''} />)}</div>
    <ol>{p.langkah.map((x, i) => { const kini = x === p.kini, sudah = x.beres || x.lewat; return <li key={x.k} className={x.beres ? 'ok' : x.lewat ? 'lewat' : kini ? 'kini' : ''} aria-current={kini ? 'step' : undefined}>
      <span className="no" aria-hidden>{x.beres ? <Check size={17} strokeWidth={3} /> : i + 1}</span><div><b>{x.judul}</b>{kini && <p>{x.ket}</p>}{sudah && <small>{x.beres ? T`Selesai` : T`Dilewati`}</small>}
        {kini && <div className="alat"><Tombol onClick={() => jalankanAksi(app, x.aksi)}>{x.tombol}<ArrowRight size={18} aria-hidden /></Tombol><Tombol jenis="garis" onClick={() => atur({ lewat: [...s.panduan.lewat, x.k] })}>{T`Lewati`}</Tombol></div>}</div>
      {!kini && !x.beres && <button type="button" className="tautan" aria-label={x.tombol + ': ' + x.judul} onClick={() => jalankanAksi(app, x.aksi)}>{T`Kerjakan`}</button>}</li> })}</ol>
    {!p.kini && <Tombol onClick={() => atur({ tutup: true })}>{T`Selesai`}</Tombol>}</Laci>
}
