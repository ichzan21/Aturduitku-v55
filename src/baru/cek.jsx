// Cek tiga angka tiap bulan, ganti mata uang, dan pilih menu.
import { T } from './bahasa.js'
import { useState } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { MATA, bulat, iso, namaBulan, geserBulan, rp, uangKini } from './uang.js'
import { Bar, Isian, Kelompok, Oyen, Pilih, Sheet, Tombol, useApp, useUang } from './ui.jsx'

export const runtunCek = s => { let n = 0, ym = iso().slice(0, 7); const a = new Set((s.cek || []).map(c => c.ym)); if (!a.has(ym)) ym = geserBulan(ym, -1); while (a.has(ym)) { n++; ym = geserBulan(ym, -1) } return n }
export function Cek({ tutup }) {
  const { s, r, act, go } = useApp(), { u, U } = useUang(), [i, setI] = useState(0), ym = iso().slice(0, 7), lalu = (s.cek || []).filter(c => c.ym < ym).sort((a, b) => b.ym.localeCompare(a.ym))[0]
  const naik = r.bersih >= 0, maks = Math.max(r.masuk, r.keluar, 1), tipis = r.kat.filter(k => k.alokasi).sort((a, b) => b.pakai / b.alokasi - a.pakai / a.alokasi).slice(0, 3), beda = lalu ? bulat(r.bersihTotal - lalu.bersih) : null
  const punya = [[T`Dompet`, r.likuid, '--c1'], [T`Goals`, r.goals, '--c3'], [T`Aset tetap`, r.aset, '--c4'], [T`Amplop`, r.amplop, '--c2'], [T`Piutang`, r.piutang, '--c5']].filter(x => x[1] > 0)
  const langkah = [
    { f: naik ? 'mint' : 'coral', t: T`Arus kas`, n: r.bersih, k: !r.masuk && !r.keluar ? T`Belum ada catatan di periode ini.` : naik ? T`Yang masuk lebih banyak daripada yang keluar.` : T`Yang keluar lebih banyak daripada yang masuk.`, ke: [T`Buka Laporan`, 'laporan'], isi: [[T`Masuk`, r.masuk], [T`Keluar`, r.keluar]].map(([n, v]) => <div className="brs" key={n}><span>{n}<b>{U(v)}</b></span><Bar n={v / maks * 100} warna="var(--ink)" /></div>) },
    { f: r.sisa < 0 ? 'coral' : 'pink', t: r.sisa < 0 ? T`Lewat budget` : T`Sisa budget`, n: Math.abs(r.sisa), k: !r.alokasi ? T`Budget belum diatur.` : r.lewat.length ? T`${r.lewat.length} kategori sudah lewat batas.` : T`Semua kategori masih aman, ${r.hariSisa} hari lagi.`, ke: [T`Buka Budget`, 'budget'], isi: tipis.map(k => <div className="brs" key={k.id}><span>{k.nama}<b>{k.pakai > k.alokasi ? T`lewat ${u(k.pakai - k.alokasi)}` : T`sisa ${u(k.alokasi - k.pakai)}`}</b></span><Bar n={k.pakai / k.alokasi * 100} warna={k.pakai > k.alokasi ? 'var(--merah)' : 'var(--ink)'} /></div>) },
    { f: 'lilac', t: T`Kekayaan bersih`, n: r.bersihTotal, k: beda == null ? T`Semua yang kamu punya, dikurangi utang.` : beda === 0 ? T`Sama seperti cek ${namaBulan(lalu.ym)}.` : beda > 0 ? T`Naik ${u(beda)} sejak cek ${namaBulan(lalu.ym)}.` : T`Turun ${u(-beda)} sejak cek ${namaBulan(lalu.ym)}.`, ke: [T`Buka Aset`, 'aset'], isi: <><div className="pita">{punya.map(([n, v, c]) => <i key={n} style={{ flexGrow: v, '--c': `var(${c})` }} />)}</div><ul className="keping">{punya.map(([n, v, c]) => <li key={n}><i style={{ background: `var(${c})` }} />{n}<b>{u(v)}</b></li>)}{r.utang > 0 && <li><i className="kos" />{T`Utang${<b>−{u(r.utang)}</b>}`}</li>}</ul></> },
  ], x = langkah[i], selesai = () => { act({ type: 'atur', nilai: { cek: [{ ym, tgl: iso(), bersih: r.bersihTotal }, ...(s.cek || []).filter(c => c.ym !== ym)] } }); setI(3) }
  return <Sheet judul={T`Cek tiga angka`} kelas={'cek3 f-' + (x?.f || 'mango')} lebar={520} onClose={tutup}><div onKeyDown={e => { if (e.key === 'ArrowRight' && i < 2) setI(i + 1); if (e.key === 'ArrowLeft' && i > 0 && i < 3) setI(i - 1) }}>
    <div className="garis3" aria-label={T`Langkah ${Math.min(i + 1, 3)} dari 3`} role="img">{[0, 1, 2].map(k => <i key={k} className={k <= i ? 'ok' : ''} />)}</div>
    {x ? <div className="halaman" key={i}><h3>{x.t}</h3><strong>{U(x.n)}</strong><p>{x.k}</p><div>{x.isi}</div><footer>{i > 0 && <button type="button" className="bulat" aria-label={T`Angka sebelumnya`} onClick={() => setI(i - 1)}><ArrowLeft size={20} /></button>}<button type="button" className="tautan" onClick={() => go(x.ke[1])}>{x.ke[0]}</button><Tombol onClick={() => i < 2 ? setI(i + 1) : selesai()} autoFocus>{i < 2 ? T`Lanjut` : T`Selesai`}<ArrowRight size={18} /></Tombol></footer></div>
      : <div className="halaman tamat"><Oyen gaya="cheer" /><h3>{T`Cek ${namaBulan(ym)} beres`}</h3><p>{T`${runtunCek(s) > 1 ? T`Sudah ${runtunCek(s)} bulan berturut-turut. ` : ''}Bulan depan Oyen bandingkan kekayaan bersihmu dengan angka hari ini.`}</p><Tombol onClick={tutup}>{T`Tutup`}</Tombol></div>}</div></Sheet>
}

// "1 RM = Rp 3.800": kurs ditulis dari sisi mata uang yang nilainya lebih besar supaya mudah dicocokkan dengan aplikasi kurs.
const baca1 = (t, m) => { const v = Number(m.desimal === ',' ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '')); return Number.isFinite(v) && v > 0 ? v : null }
export function Mata({ tutup }) {
  const { s, act } = useApp(), kini = uangKini(), [k, setK] = useState(Object.keys(MATA).find(x => x !== kini.kode)), [cara, setCara] = useState('kurs'), [t, setT] = useState(''), m = MATA[k], balik = kini.kode === 'IDR' || (kini.kode === 'THB' && k !== 'IDR')
  const v = baca1(t.trim(), balik ? kini : m), kali = v && (balik ? 1 / v : v), d = s.dompet[0], sah = cara === 'simbol' || kali
  return <Sheet judul={T`Ganti mata uang`} onClose={tutup} aksi={<Tombol disabled={!sah} onClick={() => { act({ type: 'mata', ke: m.kode, kali: cara === 'kurs' ? kali : null }, T`Mata uang jadi ${T(m.nama)}`); tutup() }}>{T`Ganti ke ${m.simbol}`}</Tombol>}>
    <div className="mata" role="radiogroup" aria-label={T`Mata uang`}>{Object.values(MATA).map(x => <button type="button" role="radio" key={x.kode} aria-checked={x.kode === k} disabled={x.kode === kini.kode} onClick={() => { setK(x.kode); setT('') }}><b>{x.simbol}</b><span>{T(x.nama)}<small>{x.kode === kini.kode ? T`Dipakai sekarang` : x.kode}</small></span></button>)}</div>
    <Kelompok label={T`Catatan yang sudah ada`}><Pilih label={T`Catatan yang sudah ada`} nilai={cara} onPilih={setCara} opsi={[['kurs', T`Hitung ulang dengan kurs`], ['simbol', T`Ganti simbol saja`]]} /></Kelompok>
    {cara === 'kurs' ? <Isian label={balik ? T`1 ${m.simbol} sama dengan berapa ${kini.simbol}?` : T`1 ${kini.simbol} sama dengan berapa ${m.simbol}?`} ket={T`Lihat kurs hari ini di aplikasi bankmu. Kurs tidak diambil otomatis.`}><input id="kurs" inputMode="decimal" autoComplete="off" value={t} onChange={e => setT(e.target.value.replace(/[^\d.,]/g, ''))} /></Isian> : <p>{T`Angkanya tetap sama dan hanya simbolnya yang berubah. Pakai ini kalau catatanmu dari awal memang ${T(m.nama)}.`}</p>}
    {sah && d && <p className="dampak">{T`Saldo ${d.nama} ${rp(d.saldo)} jadi ${<b>{rp(cara === 'kurs' ? d.saldo * kali : d.saldo, m)}</b>}`}</p>}</Sheet>
}
