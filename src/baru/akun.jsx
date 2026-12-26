// Lembar dan panel yang bekerja lewat server: kata sandi pelanggan, cadangan, reset data, dan pantauan aplikasi.
import { T, bhs } from './bahasa.js'
import { useEffect, useState } from 'react'
import { Bot, Database, HardDrive, RefreshCw, Send, Smartphone, X } from 'lucide-react'
import { Isian, Kosong, Laci, Sheet, Tombol, useApp } from './ui.jsx'

export const waktu = v => { const d = v && new Date(v); return d && !isNaN(d) ? d.toLocaleString(bhs === 'en' ? 'en-GB' : 'id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '' }

export function Sandi({ tutup, user }) {
  const { otak, info } = useApp(), [a, setA] = useState(''), [b, setB] = useState(''), [lihat, setLihat] = useState(false), [salah, setSalah] = useState(''), [sibuk, setSibuk] = useState(false)
  const kirim = async e => { e?.preventDefault(); if (sibuk) return; setSibuk(true); setSalah(''); const g = await otak.admin.setSandi(user, a, b); setSibuk(false); if (g) return setSalah(T(g)); info(T`Kata sandi ${user.displayName || user.email} sudah diganti`); tutup() }
  return <Sheet judul={T`Ganti kata sandi pelanggan`} kunci={sibuk} onClose={tutup} aksi={<>{salah && <p className="salah" role="alert">{salah}</p>}<Tombol disabled={sibuk || !a || !b} onClick={kirim}>{sibuk ? T`Mengganti…` : T`Ganti kata sandi`}</Tombol></>}>
    <form onSubmit={kirim} autoComplete="off"><p>{T`Untuk ${<b>{user.email}</b>}. Kabari pelanggannya setelah diganti, lalu minta mereka menggantinya lagi sendiri.`}</p>
      <Isian label={T`Kata sandi baru`} ket={T`Minimal 8 karakter.`}><input id="sandi1" type={lihat ? 'text' : 'password'} autoComplete="new-password" value={a} onChange={e => { setA(e.target.value); setSalah('') }} /></Isian>
      <Isian label={T`Ulangi kata sandi`}><input id="sandi2" type={lihat ? 'text' : 'password'} autoComplete="new-password" value={b} onChange={e => { setB(e.target.value); setSalah('') }} /></Isian>
      <label className="centangan"><input type="checkbox" checked={lihat} onChange={e => setLihat(e.target.checked)} />{T`Tampilkan kata sandi`}</label><button hidden /></form></Sheet>
}

export function PulihAdmin() {
  const { pulih: { form: f, pilih, yakin, jalankan, tutup } } = useApp().otak.admin
  return <Sheet judul={T`Pulihkan cadangan pelanggan`} kunci={f.busy} onClose={tutup} aksi={<>{f.error && <p className="salah" role="alert">{T(f.error)}</p>}<Tombol disabled={!f.backup || !f.confirmed || f.busy} onClick={jalankan}>{f.busy ? T`Memulihkan…` : T`Pulihkan ke akun ini`}</Tombol></>}>
    <p>{T`Data dari berkas akan ditulis ke akun ${<b>{f.expectedEmail}</b>}. Hanya bisa untuk akun yang masih kosong.`}</p>
    <Isian label={T`Berkas cadangan JSON`}><input id="pulih-berkas" type="file" accept=".json,application/json" disabled={f.busy} onChange={e => pilih(e.target.files[0])} /></Isian>
    {f.backup && <><p className="dampak">{T`Berisi ${(f.backup.data || f.backup).txs?.length ?? 0} transaksi dan ${(f.backup.data || f.backup).dompet?.length ?? 0} dompet.`}</p><label className="centangan"><input type="checkbox" checked={f.confirmed} disabled={f.busy} onChange={e => yakin(e.target.checked)} />{T`Berkas ini milik pelanggan tersebut`}</label></>}</Sheet>
}

export function HapusSemua({ tutup }) {
  const { otak: { hapusSemua: h, unduhCadangan }, s } = useApp(), [q, setQ] = useState('')
  useEffect(() => h.bersihkan, [])
  return <Sheet judul={T`Mulai dari nol?`} kunci={h.sibuk} onClose={tutup} aksi={<>{h.salah && <p className="salah" role="alert">{T(h.salah)}</p>}<Tombol jenis="bahaya" disabled={q !== 'RESET' || h.sibuk} onClick={() => h.jalankan(q)}>{h.sibuk ? T`Menghapus…` : T`Hapus semua catatan`}</Tombol></>}>
    <p>{T`${s.tx.length} transaksi, ${s.dompet.length} dompet, budget, goal, dan utang di akun ini dihapus dari semua perangkat. Tidak bisa diurungkan.`}</p>
    <Tombol jenis="garis" onClick={unduhCadangan}>{T`Unduh cadangan dulu`}</Tombol>
    <Isian label={T`Ketik RESET untuk melanjutkan`}><input id="reset" autoComplete="off" autoCapitalize="characters" value={q} onChange={e => setQ(e.target.value.toUpperCase())} /></Isian></Sheet>
}

// Tawaran memasang aplikasi ke layar utama. Hilang setelah dipasang atau ditutup.
export function Pasang() {
  const { pasang: p } = useApp().otak
  if (p.terpasang || p.ditutup || !(p.bisa || p.ios)) return null
  return <section className="pasang"><Smartphone size={26} aria-hidden /><div><b>{T`Buka AturDuitku langsung dari layar utama`}</b><p>{p.ios ? T`Di Safari, ketuk Bagikan lalu pilih Tambah ke Layar Utama.` : T`Tanpa Play Store, dan tidak memakan tempat.`}</p></div>{p.bisa && <Tombol onClick={p.jalankan}>{T`Pasang aplikasi`}</Tombol>}<button type="button" className="bulat" aria-label={T`Tutup tawaran pasang aplikasi`} onClick={p.tutup}><X size={18} /></button></section>
}

const JENIS_KEJADIAN = e => e.category === 'incident' ? e.resolved ? T`Sudah ditangani` : T`Perlu ditangani` : e.category === 'performance' ? T`Terasa lambat` : e.type === 'api_network_error' ? T`Koneksi pengguna terputus` : e.type === 'api_timeout' ? T`Server terlalu lama menjawab` : e.type === 'storage_connection_lost' ? T`Penyimpanan perangkat pulih` : T`Perlindungan sinkronisasi`
export function Pantau() {
  const { otak, info } = useApp(), { pantau: p } = otak.admin, [d, setD] = useState(null), [salah, setSalah] = useState(''), [sibuk, setSibuk] = useState('')
  const jalan = async (nama, f) => { if (sibuk) return; setSibuk(nama); setSalah(''); try { await f() } catch (e) { setSalah(T(e.message || 'Pantauan belum bisa dimuat.')); if (nama === 'muat') p.lapor(e) } finally { setSibuk('') } }
  const muat = () => jalan('muat', async () => setD(await p.muat()))
  useEffect(() => { muat() }, [])
  const l = d?.services || {}, akhir = waktu(d?.serviceDetails?.latestBackupAt), n = d?.summary || {}, siap = v => v ? T`Siap` : T`Belum diatur`
  return <><Laci id="a-pantau" judul={<>{T`Kesehatan aplikasi`}</>} aksi={<Tombol jenis="garis" disabled={!!sibuk} onClick={muat}><RefreshCw size={18} aria-hidden />{sibuk === 'muat' ? T`Memuat…` : T`Muat ulang`}</Tombol>}>
      {salah && <p className="salah" role="alert">{salah}</p>}
      <div className="ukur">{[[T`Error 24 jam terakhir`, n.last24Hours], [T`Lambat 1 jam terakhir`, n.performance1Hour], [T`Belum ditangani`, n.unresolved]].map(([k, v]) => <div key={k} className={v ? 'x' : v === 0 ? 'ok' : ''}><span>{k}</span><b>{v ?? '-'}</b></div>)}</div>
      {d && ((d.recent || []).length ? <ul className="cek kejadian">{d.recent.slice(0, 8).map(e => <li key={e.id}><span><b>{JENIS_KEJADIAN(e)}</b><small>{e.message || e.type}</small><small>{[waktu(e.createdAt), e.route, e.component, e.durationMs > 0 && `${e.durationMs} ms`, e.appVersion].filter(Boolean).join(', ')}</small></span>{e.category === 'incident' && !e.resolved && <Tombol jenis="garis" disabled={!!sibuk} onClick={() => jalan(e.id, async () => { await p.kirim({ action: 'resolve_incident', incidentId: e.id }); setD(await p.muat()) })}>{sibuk === e.id ? T`Menyimpan…` : T`Tandai selesai`}</Tombol>}</li>)}</ul> : <Kosong kecil judul={T`Aplikasi sehat`} gaya="cheer">{T`Belum ada kejadian yang tercatat.`}</Kosong>)}</Laci>
    <Laci judul={<>{T`Layanan server`}</>}><ul className="layanan">{[[Bot, 'AI', l.ai, siap(l.ai)], [Send, 'Telegram', l.telegram, siap(l.telegram)], [Database, 'Firebase', l.firebase, siap(l.firebase)], [HardDrive, T`Cadangan server`, l.backup, akhir || siap(l.backup)]].map(([I, t, ok, ket]) => <li key={t}><I size={20} aria-hidden /><b>{t}</b><span className={'cap ' + (d ? ok ? 'aman' : 'hampir' : '')}>{d ? ket : '-'}</span></li>)}</ul>
      <Tombol jenis="garis" disabled={!!sibuk || !l.telegram} onClick={() => jalan('tele', async () => { await p.kirim({ action: 'test_telegram' }); info(T`Pesan tes terkirim ke Telegram admin`) })}><Send size={18} aria-hidden />{sibuk === 'tele' ? T`Mengirim…` : T`Kirim pesan tes Telegram`}</Tombol></Laci></>
}
