import { T } from '../bahasa.js'
import { useMemo, useState } from 'react'
import { internalTransferPairsForReview } from '../../financeLedger.js'
import { Check, Download, FileInput, Plus, Search, Trash2, Pencil, History, Scale } from 'lucide-react'
import { Panggung } from '../App.jsx'
import { ArrowDownLeft, ArrowUpRight, Baris, Chip, Kalender, Kosong, Logo, Tombol, Uang, pilihId, useApp, useSeret, useUang, ArrowLeftRight, Laci } from '../ui.jsx'
import { Tumpukan } from '../kartu.jsx'
import { Jejak } from '../grafik.jsx'
import { dari, geser, hariKe, iso, namaBulan, tgl } from '../uang.js'
import { jumlah, rekap, riwayat, urut } from '../buku.js'
import { unduh, csv } from './unduh.js'

const KELUAR = ['out', 'nabung', 'inves']
export function Dompet() {
  const { s, buka } = useApp()
  return s.dompet.length ? <IsiDompet /> : <Panggung judul={T`Dompet`}><Kosong judul={T`Belum ada dompet`} gaya="wave">{T`Tambahkan rekening, e-wallet, atau uang tunai yang kamu pakai.`}</Kosong><div className="tengah"><Tombol onClick={() => buka('dompet')}><Plus size={18} />{T`Tambah dompet`}</Tombol></div></Panggung>
}
function IsiDompet() {
  const { s, r, act, buka, tanya } = useApp(), { u, U, D } = useUang(), dp = s.dompet.find(d => d.id === s.aktif) || s.dompet[0], jalan = riwayat(s, dp.id), akhir = jalan.slice(0, 3), bln = jalan.filter(t => t.tgl >= r.a), alir = [jumlah(bln.filter(t => t.ubah > 0), t => t.ubah), -jumlah(bln.filter(t => t.ubah < 0), t => t.ubah)]
  const seret = useSeret((a, b) => buka('tx', { isi: { tipe: 'tf', dompet: a, ke: pilihId(s.dompet, b) } }))
  const tambah = () => buka('dompet')
  return <><Panggung judul={T`Dompet`} ket={<>{T`Total ${<b>{U(r.likuid)}</b>} di ${s.dompet.length} dompet. Ketuk kartu untuk memilih, seret kartu depan ke kartu lain untuk transfer.`}</>} aksi={<><Tombol jenis="tipis" onClick={() => buka('mutasi')}><FileInput size={18} />{T`Impor mutasi`}</Tombol><Tombol onClick={tambah}><Plus size={18} />{T`Tambah dompet`}</Tombol></>}>
    <div className="rak"><Tumpukan penuh jarak={58} seret={seret} onDepan={d => buka('riwayat', { id: d.id })} />
      <div className="isikartu" key={dp.id}><p>{dp.nama}{dp.no && ` •••• ${dp.no}`}</p><strong><Uang n={dp.saldo} gema /></strong><dl><div><dt>{T`Masuk bulan ini`}</dt><dd>{D(alir[0])}</dd></div><div><dt>{T`Keluar bulan ini`}</dt><dd>{D(alir[1])}</dd></div><div><dt>{T`Porsi saldo`}</dt><dd>{Math.round(dp.saldo / (r.likuid || 1) * 100)}%</dd></div></dl>
        <div className="alat"><Tombol disabled={s.dompet.length < 2} onClick={() => buka('tx', { isi: { tipe: 'tf', dompet: dp.id, ke: s.dompet.find(x => x.id !== dp.id)?.id } })}><ArrowLeftRight size={18} />{T`Transfer`}</Tombol><Tombol jenis="tipis" onClick={() => buka('tx', { isi: { tipe: 'in', dompet: dp.id } })}><ArrowDownLeft size={18} />{T`Masuk`}</Tombol><Tombol jenis="tipis" onClick={() => buka('tx', { isi: { tipe: 'out', dompet: dp.id } })}><ArrowUpRight size={18} />{T`Keluar`}</Tombol></div>
        {akhir.length > 0 && <ul className="cek">{akhir.map(t => <li key={t.id}><span><b>{t.ket}</b><small>{tgl(t.tgl)}</small></span><b className={t.ubah > 0 ? 'in' : ''}>{t.ubah > 0 ? '+' : ''}{D(t.ubah)}</b></li>)}</ul>}</div></div></Panggung>
    <div className="lantai"><Laci aksi={<Tombol jenis="garis" onClick={() => buka('tx', { isi: { tipe: 'tf', ke: s.dompet.find(x => x.id !== s.aktif)?.id } })}><ArrowLeftRight size={18} />{T`Transfer`}</Tombol>} judul={<>{T`Kelola dompet`}</>}>
      {s.dompet.map(d => { const a = riwayat(s, d.id).filter(t => t.tgl >= r.a), m = jumlah(a.filter(t => t.ubah > 0), t => t.ubah), k = -jumlah(a.filter(t => t.ubah < 0), t => t.ubah); return <article className="olah" key={d.id}><Logo d={d} size={44} /><div><b>{d.nama}</b><small>{T`Bulan ini masuk ${u(m)}, keluar ${u(k)}`}</small></div><strong>{D(d.saldo)}</strong><div className="alat"><Tombol jenis="tipis" onClick={() => buka('riwayat', { id: d.id })}><History size={18} />{T`Riwayat`}</Tombol><Tombol jenis="tipis" onClick={() => buka('cocok', { id: d.id })}><Scale size={18} />{T`Cocokkan`}</Tombol><button type="button" className="bulat" aria-label={T`Ubah ` + d.nama} onClick={() => buka('dompet', { edit: d })}><Pencil size={18} /></button><button type="button" className="bulat" aria-label={T`Hapus ` + d.nama} onClick={() => tanya({ judul: T`Hapus ${d.nama}?`, isi: T`Saldo ${U(d.saldo)} tidak lagi dihitung. Catatan transaksinya tetap ada di riwayat.`, ya: T`Hapus dompet`, aksi: () => act({ type: 'buang', di: 'dompet', id: d.id }, T`${d.nama} dihapus`) })}><Trash2 size={18} /></button></div></article> })}</Laci></div></>
}

// Transfer ke dompet sendiri yang dikenali saat impor. Pengguna memastikan sekali, setelah itu tidak ditanya lagi.
function Pasangan() {
  const { otak, act } = useApp(), { U } = useUang(), a = useMemo(() => internalTransferPairsForReview(otak.data.txs, otak.data.dompet), [otak.data.txs, otak.data.dompet])
  if (!a.length) return null
  return <Laci judul={<>{T`Ini transfer ke dompetmu sendiri?`}</>} aksi={a.length > 1 && <button type="button" className="tautan" onClick={() => act({ type: 'pasangan', ids: a.map(x => x.pairId), cek: true }, T`${a.length} transfer dipastikan`)}>{T`Semua benar`}</button>}><p>{T`Oyen menemukan uang keluar dan masuk yang sama di dua dompet. Sudah dikeluarkan dari hitungan pemasukan dan pengeluaran.`}</p>
    {a.slice(0, 5).map(x => <article className="olah" key={x.pairId}><span className="ik f-sky"><ArrowLeftRight size={20} aria-hidden /></span><div><b>{T`${x.fromWallet?.nama || T`Dompet terhapus`} ke ${x.toWallet?.nama || T`Dompet terhapus`}`}</b><small>{tgl(x.tgl)}, {x.description}{x.fee > 0 && T`, biaya ${U(x.fee)}`}</small></div><strong>{U(x.amount)}</strong><div className="alat"><Tombol jenis="garis" onClick={() => act({ type: 'pasangan', ids: [x.pairId], cek: true }, T`Transfer dipastikan`)}><Check size={18} aria-hidden />{T`Benar`}</Tombol><Tombol jenis="tipis" onClick={() => act({ type: 'pasangan', ids: [x.pairId] }, T`Dihitung sebagai transaksi biasa`)}>{T`Bukan`}</Tombol></div></article>)}{a.length > 5 && <small>{T`${a.length - 5} lagi setelah ini.`}</small>}</Laci>
}
export function Transaksi() {
  const { s, r, buka, saring } = useApp(), { u, U } = useUang(), k = iso()
  const [q, setQ] = useState(''), [tipe, setTipe] = useState(''), [dompet, setDompet] = useState(null), [kat, setKat] = useState(saring && 'kat' in saring ? saring.kat ?? 'luar' : ''), [rentang, setRentang] = useState(saring?.rentang || [r.a, r.b]), [kal, setKal] = useState(''), [n, setN] = useState(60)
  const cepat = [[T`Bulan ini`, [r.a, r.b]], [T`Hari ini`, [k, k]], [T`7 hari`, [geser(k, -6), k]], [T`Semua`, ['', '9999']]], sama = a => a[0] === rentang[0] && a[1] === rentang[1]
  const a = useMemo(() => urut(s.tx.filter(t => t.tgl >= rentang[0] && t.tgl <= rentang[1] && (!tipe || (tipe === 'lain' ? !['in', 'out'].includes(t.tipe) : t.tipe === tipe)) && (dompet == null || t.dompet === dompet || t.ke === dompet) && (!kat || (kat === 'luar' ? KELUAR.includes(t.tipe) && t.kat == null : KELUAR.includes(t.tipe) && String(t.kat) === String(kat))) && (!q || `${t.ket} ${t.namaKat || ''} ${t.sub || ''}`.toLowerCase().includes(q.toLowerCase())))), [s.tx, rentang, tipe, dompet, kat, q])
  const x = rekap(a, '', '9999'), grup = [...new Set(a.slice(0, n).map(t => t.tgl))]
  const hari = useMemo(() => Array.from({ length: 30 }, (_, i) => geser(k, i - 29)), [k]), nilai = {}; for (const t of s.tx) if (t.tipe === 'out') nilai[t.tgl] = (nilai[t.tgl] || 0) + t.jml
  const aktif = q || tipe || dompet != null || kat || !sama([r.a, r.b])
  return <><Panggung judul={T`Transaksi`} ket={<>{T`Masuk ${<b>{U(x.masuk)}</b>}, keluar ${<b>{U(x.keluar)}</b>}${x.nabung > 0 && <>{T`, ditabung ${<b>{U(x.nabung)}</b>}`}</>}, selisih ${<b>{U(x.bersih)}</b>}`}</>} aksi={<><Tombol jenis="tipis" onClick={() => buka('impor')}><FileInput size={18} />{T`Catat banyak`}</Tombol><Tombol onClick={() => buka(s.dompet.length ? 'tx' : 'dompet')}><Plus size={18} />{s.dompet.length ? T`Tambah transaksi` : T`Tambah dompet dulu`}</Tombol></>}>
    <Jejak hari={hari} nilai={nilai} kini={k} pilihan={rentang[0] === rentang[1] ? rentang[0] : null} onPilih={d => setRentang(v => v[0] === d && v[1] === d ? [r.a, r.b] : [d, d])} /></Panggung>
    <div className="lantai"><Pasangan /><div className="saring"><label className="cariq"><Search size={18} aria-hidden /><input id="t-cari" aria-label={T`Cari catatan`} placeholder={T`Cari catatan`} value={q} onChange={e => setQ(e.target.value)} /></label>
      <select id="t-dompet" aria-label={T`Dompet`} value={dompet ?? ''} onChange={e => setDompet(pilihId(s.dompet, e.target.value))}><option value="">{T`Semua dompet`}</option>{s.dompet.map(d => <option key={d.id} value={d.id}>{d.nama}</option>)}</select>
      <select id="t-tipe" aria-label={T`Jenis`} value={tipe} onChange={e => setTipe(e.target.value)}><option value="">{T`Semua jenis`}</option><option value="out">{T`Keluar`}</option><option value="in">{T`Masuk`}</option><option value="lain">{T`Pindah dana`}</option></select>
      <select id="t-kat" aria-label={T`Kategori`} value={kat} onChange={e => setKat(e.target.value)}><option value="">{T`Semua kategori`}</option>{s.kat.map(k => <option key={k.id} value={k.id}>{T(k.nama)}</option>)}<option value="luar">{T`Di luar budget`}</option></select>
      <Tombol jenis="garis" disabled={!a.length} onClick={() => unduh(buka, 'transaksi.csv', csv(s, a), 'text/csv')}><Download size={18} />{T`Ekspor CSV`}</Tombol></div>
      <div className="chips">{cepat.map(([t, v]) => <Chip key={t} aktif={sama(v)} onClick={() => { setRentang(v); setKal('') }}>{t}</Chip>)}{[['dari', 0], ['sampai', 1]].map(([t, i]) => <Chip key={t} aria-expanded={kal === t} aktif={!cepat.some(c => sama(c[1]))} onClick={() => setKal(kal === t ? '' : t)}>{t === 'dari' ? T`Dari ` : T`Sampai `}{/^\d{4}-/.test(rentang[i]) ? tgl(rentang[i]) : T`tanggal`}</Chip>)}{aktif && <button type="button" className="tautan" onClick={() => { setQ(''); setTipe(''); setDompet(null); setKat(''); setRentang([r.a, r.b]) }}>{T`Atur ulang`}</button>}</div>
      {kal && <Kalender key={kal} nilai={/^\d{4}-/.test(rentang[kal === 'dari' ? 0 : 1]) ? rentang[kal === 'dari' ? 0 : 1] : k} onPilih={d => { setRentang(v => kal === 'dari' ? [d, v[1] < d ? d : v[1]] : [v[0] > d ? d : v[0], d]); setKal('') }} />}
      {a.length > 0 && <p className="petunjuk">{T`Geser transaksi ke kiri untuk mengubah atau menghapusnya.`}</p>}
      {grup.map(g => { const h = a.filter(t => t.tgl === g), o = jumlah(h.filter(t => t.tipe === 'out')), i = jumlah(h.filter(t => t.tipe === 'in')); return <section className="harian" key={g}><header><h2><span className="cakram">{+g.slice(8)}</span>{hariKe(dari(g).getDay())}{g.slice(0, 7) !== k.slice(0, 7) && `, ${namaBulan(g.slice(0, 7))}`}</h2><span>{o > 0 && T`Keluar ${u(o)}`}{o > 0 && i > 0 && ', '}{i > 0 && T`Masuk ${u(i)}`}</span></header><div>{h.map(t => <Baris key={t.id} t={t} />)}</div></section> })}
      {a.length > n && <Tombol jenis="garis" onClick={() => setN(n + 60)}>{T`Tampilkan lebih banyak`}</Tombol>}
      {!a.length && <Kosong judul={T`Tidak ada yang cocok`}>{T`Ubah saringan atau catat transaksi baru.`}</Kosong>}</div></>
}
