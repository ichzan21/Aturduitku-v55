// Semua yang tampil sebelum aplikasi terbuka: masuk, daftar, lupa sandi, menunggu persetujuan, gangguan, pulihkan data, dan penyiapan awal.
// Bentuknya satu: selembar kertas yang keluar dari dompet Oyen. Saku dompetnya berisi bantuan.
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Clock, Eye, EyeOff, LogOut, Plus, RefreshCw, Trash2, Upload } from 'lucide-react'
import { bhs, T } from './bahasa.js'
import { pakaiUang, rp } from './uang.js'
import { rapikanPesan } from './perangkat.js'
import { Chip, Isian, Logo, Nominal, Oyen, Pilih, Sheet, Tombol } from './ui.jsx'
import './gerbang.css'

const pesan = t => T(rapikanPesan(t))
function Kertas({ gaya = 'wave', judul, ket, children, saku, id, kembali, ...p }) {
  return <main className="gerbang" aria-labelledby={id} {...p}>{kembali && <a className="pulang" href="#depan"><ArrowLeft size={18} aria-hidden />{T`Halaman depan`}</a>}
    <div className="dompetG"><Oyen gaya={gaya} key={gaya} /><section className="kertasG"><h1 id={id}>{judul}</h1>{ket && <p>{ket}</p>}{children}</section>
      <footer className="sakuG">{saku}</footer></div></main>
}
const Bantuan = ({ bantuan, teks }) => <><p>{teks}</p><div><a href={bantuan.wa}>{T`WhatsApp admin`}</a><a href={bantuan.ig} target="_blank" rel="noreferrer">{T`Instagram`}</a></div></>
const Google = () => <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" /><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" /><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" /><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" /></svg>

function Masuk({ otak }) {
  const { masuk: m, bantuan } = otak, [lihat, setLihat] = useState(false), [lupa, setLupa] = useState(false), daftar = m.mode === 'signup'
  const isi = (k, v) => { m.setForm(f => ({ ...f, [k]: v })); m.setSalah(s => ({ ...s, [k]: false })) }, ganti = mode => { m.setMode(mode); m.bersihkan(); setLihat(false) }
  const kolom = (k, label, p) => <label className="isian"><span>{label}</span><span className="kolom"><input id={'auth-' + k} value={m.form[k]} aria-invalid={!!m.salah[k]} aria-describedby={m.pesan ? 'auth-error' : undefined} onChange={e => isi(k, e.target.value)} {...p} />{k === 'password' && <button type="button" className="bulat" aria-label={lihat ? T`Sembunyikan kata sandi` : T`Lihat kata sandi`} onClick={() => setLihat(!lihat)}>{lihat ? <EyeOff size={20} /> : <Eye size={20} />}</button>}</span></label>
  if (lupa) return <Lupa otak={otak} kembali={() => { setLupa(false); m.bersihkan() }} />
  return <Kertas kembali id="auth-title" gaya={daftar ? 'cheer' : 'wave'} judul={daftar ? T`Buat akun` : T`Masuk ke akunmu`} saku={<Bantuan bantuan={bantuan} teks={T`Akun baru terbuka setelah pembayaranmu dicocokkan admin. Ada kendala? Tanya di sini.`} />}>
    <Pilih label={T`Masuk atau daftar`} nilai={m.mode} onPilih={ganti} opsi={[['signin', T`Masuk`], ['signup', T`Daftar`]]} />
    <button type="button" className="btn garis google" onClick={m.google} disabled={!!m.sibuk} aria-busy={m.sibuk === 'google'}><Google />{m.sibuk === 'google' ? T`Membuka Google` : daftar ? T`Daftar dengan Google` : T`Masuk dengan Google`}</button>
    {m.pesanGoogle && <div className="salahG" role="alert"><p>{pesan(m.pesanGoogle)}</p><button type="button" className="tautan" onClick={() => location.reload()}>{T`Muat ulang halaman`}</button></div>}
    <p className="atauG">{T`atau pakai email`}</p>
    <form noValidate onSubmit={e => { e.preventDefault(); m.kirim() }}>
      {daftar && kolom('name', T`Nama lengkap`, { autoComplete: 'name', maxLength: 60 })}
      {kolom('email', T`Email`, { type: 'email', autoComplete: 'email', autoCapitalize: 'none', spellCheck: false, inputMode: 'email' })}
      {kolom('password', T`Kata sandi`, { type: lihat ? 'text' : 'password', autoComplete: daftar ? 'new-password' : 'current-password' })}
      {m.pesan && <p className="salahG" id="auth-error" role="alert">{pesan(m.pesan)}</p>}
      <button className="btn utama lebarG" disabled={!!m.sibuk} aria-busy={m.sibuk === 'email'}>{m.sibuk === 'email' ? T`Sebentar` : daftar ? T`Daftar` : T`Masuk`}</button>
      {!daftar && <button type="button" className="tautan" onClick={() => setLupa(true)}>{T`Lupa kata sandi?`}</button>}</form></Kertas>
}
function Lupa({ otak, kembali }) {
  const { masuk: m, bantuan } = otak, [email, setEmail] = useState(m.form.email), [st, setSt] = useState(''), [salah, setSalah] = useState(''), sah = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  const kirim = async e => { e.preventDefault(); if (!sah) return setSalah(T`Tulis email dengan lengkap, misalnya nama@email.com.`); setSt('jalan'); setSalah(''); const g = await m.lupa(email.trim()); if (g) { setSalah(pesan(g)); setSt('') } else setSt('ok') }
  return <Kertas id="lupa-judul" gaya={st === 'ok' ? 'cheer' : 'guide'} judul={st === 'ok' ? T`Periksa emailmu` : T`Buat kata sandi baru`} ket={st === 'ok' ? T`Kalau ${email.trim()} terdaftar, tautan untuk membuat kata sandi baru sudah dikirim. Lihat juga folder spam.` : T`Tulis email akunmu. Kami kirim tautan untuk membuat kata sandi baru.`} saku={<Bantuan bantuan={bantuan} teks={T`Kalau dulu masuk lewat Google, kamu tidak punya kata sandi di sini. Pakai tombol Google saja.`} />}>
    {st === 'ok' ? <Tombol onClick={kembali}>{T`Kembali ke halaman masuk`}</Tombol> : <form noValidate onSubmit={kirim}><Isian label={T`Email`}><input id="lupa-email" type="email" autoComplete="email" autoCapitalize="none" autoFocus value={email} aria-invalid={!!salah} aria-describedby={salah ? 'lupa-salah' : undefined} onChange={e => { setEmail(e.target.value); setSalah('') }} /></Isian>
      {salah && <p className="salahG" id="lupa-salah" role="alert">{salah}</p>}<button className="btn utama lebarG" disabled={st === 'jalan'}>{st === 'jalan' ? T`Mengirim` : T`Kirim tautan`}</button><button type="button" className="tautan" onClick={kembali}>{T`Kembali ke halaman masuk`}</button></form>}</Kertas>
}

const useJeda = sampai => { const [n, setN] = useState(0); useEffect(() => { const f = () => setN(Math.max(0, Math.ceil((sampai - Date.now()) / 1000))); f(); const t = setInterval(f, 1000); return () => clearInterval(t) }, [sampai]); return n }
const Coba = ({ otak, teks, nonaktif }) => { const n = useJeda(otak.gangguan?.sampai || 0); return <Tombol disabled={n > 0 || nonaktif} onClick={() => otak.cekLagi()}><RefreshCw size={18} aria-hidden />{n > 0 ? T`Bisa dicoba lagi ${Math.ceil(n / 60)} menit lagi` : teks}</Tombol> }
const Keluar = ({ otak, ...p }) => <Tombol jenis="garis" onClick={otak.keluar} {...p}><LogOut size={18} aria-hidden />{T`Keluar akun`}</Tombol>

function Izin({ otak }) {
  const { akun, gangguan: g, bantuan } = otak, st = akun.status, ganggu = st === 'verification_unavailable', tolak = st === 'rejected'
  const [judul, ket] = ganggu ? [T`Server belum bisa memeriksa akunmu`, g?.kuota ? T`Layanan penyimpanan sedang penuh untuk hari ini. Datamu tidak dihapus. Halaman ini mencoba lagi sendiri, jadi tidak perlu daftar ulang.` : T`Datamu tidak dihapus. Halaman ini mencoba lagi sendiri saat koneksi kembali, jadi tidak perlu daftar ulang atau membersihkan browser.`]
    : tolak ? [T`Akun ini belum bisa diaktifkan`, T`Admin sudah meninjaunya. Hubungi admin kalau menurutmu ada yang keliru, sertakan email pembelian dan nomor ordermu.`] : [T`Tinggal menunggu admin`, T`Akunmu sudah dibuat. Halaman ini terbuka sendiri begitu aksesmu aktif.`]
  return <Kertas id="izin-judul" gaya={ganggu ? 'think' : tolak ? 'guide' : 'save'} judul={judul} ket={ket} saku={<Bantuan bantuan={bantuan} teks={ganggu ? T`Sudah lama tidak pulih? Kabari admin.` : T`Kirim email pembelian dan nomor order Scalev supaya lebih cepat dicek.`} />}>
    <p className="siapaG">{akun.foto && <img src={akun.foto} alt="" referrerPolicy="no-referrer" />}<span><b>{akun.nama || T`Akun baru`}</b>{akun.email}</span></p>
    {!ganggu && !tolak && <ol className="tahapG"><li className="ok"><Check size={17} strokeWidth={3} aria-hidden />{T`Akun dibuat`}</li><li className="kini"><Clock size={17} aria-hidden />{T`Admin mencocokkan pembayaran`}</li><li><i aria-hidden />{T`Akses dibuka`}</li></ol>}
    {akun.catatan && <p className="catatG"><b>{T`Catatan admin`}</b>{akun.catatan}</p>}
    <div className="alat"><Coba otak={otak} teks={T`Periksa lagi`} /><Keluar otak={otak} /></div></Kertas>
}
const BelumSiap = ({ otak }) => <Kertas data-testid="account-data-unavailable" id="data-judul" gaya="think" judul={otak.gagalMuat ? T`Data akunmu belum bisa dimuat` : T`Data akunmu belum siap`} ket={otak.gangguan?.kuota ? T`Layanan penyimpanan sedang penuh untuk hari ini. Datamu tidak dihapus, dan tidak ada yang disimpan sebelum datamu terbuka.` : T`Datamu tidak dihapus. Tidak ada yang disimpan sebelum datamu selesai dimuat, supaya catatan lama tidak tertimpa.`} saku={<Bantuan bantuan={otak.bantuan} teks={T`Kalau tetap tidak terbuka, kabari admin.`} />}>
  <p className="siapaG"><span><b>{otak.akun.nama || T`Akun`}</b>{otak.akun.email}</span></p>{otak.gangguan?.ulang && <p role="status">{T`Halaman ini mencoba lagi sendiri.`}</p>}<div className="alat"><Coba otak={otak} teks={T`Muat lagi`} /><Keluar otak={otak} /></div></Kertas>

function Pulihkan({ otak }) {
  const { pulih: p } = otak, berkas = useRef(), [yakin, setYakin] = useState(false)
  return <Kertas data-testid="account-backup-recovery" id="pulih-judul" gaya="guide" judul={T`Catatan lamamu belum ada di akun ini`} ket={T`Kalau catatannya masih terlihat di browser atau perangkat lain, unduh dulu cadangannya di sana. Jangan membersihkan data browser.`} saku={<Bantuan bantuan={otak.bantuan} teks={T`Tidak yakin harus pilih yang mana? Tanya admin dulu.`} />}>
    <p className="siapaG"><span><b>{T`Akun`}</b>{otak.akun.email}</span></p>
    <input ref={berkas} type="file" hidden aria-label={T`Pilih berkas cadangan`} accept=".json,application/json" onChange={e => { p.pilih(e.target.files?.[0]); e.target.value = '' }} />
    {p.cadangan && <p className="catatG" role="status"><b>{T`${p.cadangan.txs.length} transaksi dan ${p.cadangan.dompet.length} dompet`}</b>{T`Isinya akan disimpan ke akun di atas.`}</p>}
    {p.salah && <p className="salahG" role="alert">{pesan(p.salah)}</p>}
    <div className="alat">{p.cadangan && <Tombol disabled={p.sibuk} onClick={p.jalankan}>{p.sibuk ? T`Memulihkan` : T`Pulihkan ke akun ini`}</Tombol>}<Tombol jenis={p.cadangan ? 'garis' : 'utama'} disabled={p.sibuk} onClick={() => berkas.current.click()}><Upload size={18} aria-hidden />{p.cadangan ? T`Berkas lain` : T`Pilih berkas cadangan`}</Tombol><Tombol jenis="garis" disabled={p.sibuk} onClick={() => otak.cekLagi()}>{T`Muat lagi`}</Tombol><Keluar otak={otak} disabled={p.sibuk} /></div>
    {yakin ? <div className="catatG"><b>{T`Mulai dari kosong?`}</b>{T`Catatan lama tidak ikut masuk ke akun ini.`}<div className="alat"><Tombol jenis="garis" onClick={() => setYakin(false)}>{T`Batal`}</Tombol><Tombol jenis="bahaya" onClick={p.mulaiBaru}>{T`Ya, mulai dari kosong`}</Tombol></div></div> : <button type="button" className="tautan" disabled={p.sibuk} onClick={() => setYakin(true)}>{T`Mulai dari kosong saja`}</button>}</Kertas>
}

const AWAL = [['Bank', 'BCA'], ['E-Wallet', 'GoPay'], ['Tunai', 'Tunai']].map(([tipe, nama], i) => ({ id: i + 1, tipe, nama, saldo: 0 }))
const GAJIAN = [1, 20, 25, 28]
const POS = [['makan', 'Makan & Minum'], ['transport', 'Transportasi'], ['tagihan', 'Tagihan & Utilitas']]
function Awal({ otak }) {
  const [i, setI] = useState(0), [nama, setNama] = useState(() => (otak.akun.nama || '').split(' ')[0]), [d, setD] = useState(AWAL), [tgl, setTgl] = useState(1), [b, setB] = useState({ makan: 0, transport: 0, tagihan: 0 }), judul = useRef()
  pakaiUang(otak.uang)
  useEffect(() => { if (i) document.getElementById('awal-judul')?.scrollIntoView({ block: 'nearest' }) }, [i])
  const ganti = (id, v) => setD(d.map(x => x.id === id ? { ...x, ...v } : x)), isi = d.filter(x => x.nama.trim()), putus = d.some(x => x.saldo == null) || Object.values(b).some(v => v == null), siap = [nama.trim(), isi.length && !putus, true, !putus][i], total = Object.values(b).reduce((a, v) => a + (v || 0), 0)
  const lanjut = e => { e.preventDefault(); if (!siap) return; i < 3 ? setI(i + 1) : otak.selesaiAwal({ nama: nama.trim(), dompet: isi, budget: b, mulai: tgl }) }
  const [j, k] = [[T`Kenalan dulu, yuk`, T`Empat langkah, sekitar satu menit. Semuanya bisa diubah nanti.`], [T`Uangmu ada di mana?`, T`Tulis saldo yang ada sekarang. Hapus dompet yang tidak kamu punya.`], [T`Kapan kamu gajian?`, T`Jatah bulananmu dihitung mulai tanggal itu, bukan selalu dari tanggal 1.`], [T`Jatah sebulan`, T`Perkiraan saja. Kosongkan kalau belum tahu, nanti bisa diatur di menu Budget.`]][i]
  return <Kertas id="awal-judul" gaya={['wave', 'guide', 'think', 'save'][i]} judul={j} ket={k} saku={<><p>{T`Masuk sebagai ${otak.akun.email}`}</p><div><button type="button" onClick={otak.keluar}>{T`Keluar akun`}</button></div></>}>
    {otak.baruReset && <p className="catatG" role="status" data-testid="account-reset-success">{T`Datamu sudah dihapus dari akun. Kamu mulai lagi dari awal.`}</p>}
    <div className="garis3" role="img" aria-label={T`Langkah ${i + 1} dari 4`}>{[0, 1, 2, 3].map(x => <i key={x} className={x <= i ? 'ok' : ''} />)}</div>
    <form onSubmit={lanjut} key={i}>
      {i === 0 && <><Pilih label={T`Bahasa`} nilai={bhs} onPilih={otak.gantiBahasa} opsi={[['id', T`Bahasa Indonesia`], ['en', T`English`]]} /><Isian label={T`Nama panggilanmu`}><input id="awal-nama" autoFocus autoComplete="given-name" maxLength={30} value={nama} onChange={e => setNama(e.target.value)} /></Isian></>}
      {i === 1 && <div data-testid="onboarding-wallets" className="dompetA">{d.map(x => <div key={x.id}><Logo d={x} size={36} /><div><input aria-label={T`Nama dompet`} placeholder={T`Nama dompet`} maxLength={24} value={x.nama} onChange={e => ganti(x.id, { nama: e.target.value })} /><Nominal label={T`Saldo ${x.nama || T`dompet`}`} nilai={x.saldo} onUbah={saldo => ganti(x.id, { saldo })} /></div><button type="button" className="bulat" aria-label={T`Hapus ${x.nama || T`dompet`}`} disabled={d.length < 2} onClick={() => setD(d.filter(y => y.id !== x.id))}><Trash2 size={18} /></button></div>)}
        <div className="chips">{['Bank', 'E-Wallet', 'Tunai'].map(t => <Chip key={t} onClick={() => setD([...d, { id: Math.max(...d.map(x => x.id)) + 1, tipe: t, nama: t === 'Tunai' ? 'Tunai' : '', saldo: 0 }])}><Plus size={16} aria-hidden />{T(t)}</Chip>)}</div></div>}
      {i === 2 && <div data-testid="onboarding-gajian"><div className="chips">{GAJIAN.map(x => <Chip key={x} aktif={tgl === x} onClick={() => setTgl(x)}>{x === 1 ? T`Awal bulan atau tidak tentu` : T`Tanggal ${x}`}</Chip>)}</div><Isian label={T`Tanggal lain`}><select id="awal-tanggal" value={tgl} onChange={e => setTgl(+e.target.value)}>{Array.from({ length: 31 }, (_, x) => <option key={x} value={x + 1}>{x + 1}</option>)}</select></Isian><p className="catatG" role="status">{tgl === 1 ? T`Jatahmu dihitung dari tanggal 1 sampai akhir bulan.` : T`Jatahmu dihitung dari tanggal ${tgl} sampai sehari sebelum tanggal itu di bulan berikutnya.`}</p></div>}
      {i === 3 && <>{POS.map(([k, n]) => <Isian key={k} label={T(n)}><Nominal label={T(n)} nilai={b[k]} onUbah={v => setB({ ...b, [k]: v })} /></Isian>)}{total > 0 && <p className="catatG" role="status">{T`Totalnya ${rp(total)}, kira-kira ${rp(Math.floor(total / 30))} per hari.`}</p>}</>}
      <div className="alat">{i > 0 && <Tombol jenis="garis" onClick={() => setI(i - 1)}>{T`Kembali`}</Tombol>}<button className="btn utama" disabled={!siap}>{i < 3 ? T`Lanjut` : T`Buka AturDuitku`}<ArrowRight size={18} aria-hidden /></button></div></form></Kertas>
}

// Data di perangkat ini dan di akun sama-sama berubah. Tidak ada yang ditimpa sebelum pengguna memilih.
export function Bentrok({ otak }) {
  const { bentrok: x, sinkron } = otak, sibuk = sinkron.status === 'saving', hp = x.localData, awan = x.remote?.data || {}, lebih = (hp.txs?.length || 0) - (awan.txs?.length || 0), [yakin, setYakin] = useState(false)
  const jam = v => { const d = v && new Date(v); return d && !isNaN(d) ? d.toLocaleString(bhs === 'en' ? 'en-GB' : 'id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '' }
  const Sisi = ({ judul, a, ket, children }) => <article><h3>{judul}</h3><dl><div><dt>{T`Transaksi`}</dt><dd>{a.txs?.length || 0}</dd></div><div><dt>{T`Dompet`}</dt><dd>{a.dompet?.length || 0}</dd></div></dl><small>{ket}</small>{children}</article>
  return <Sheet judul={T`Ada dua versi catatanmu`} lebar={640} kunci onClose={() => {}}><p>{x.emptyCloudRecovery ? T`Akunmu masih kosong, sedangkan perangkat ini menyimpan catatan. Pilih yang ingin dipakai.` : T`Catatan ini juga diubah dari perangkat lain. Pilih satu yang ingin dipakai. Yang tidak dipilih akan tergantikan.`}</p>
    <div className="bentrok"><Sisi judul={T`Perangkat ini`} a={hp} ket={T`Termasuk perubahan terakhirmu di sini`}><Tombol disabled={sibuk} onClick={otak.pakaiPerangkat}>{sibuk ? T`Menyimpan` : T`Pakai yang di perangkat ini`}</Tombol></Sisi>
      <Sisi judul={T`Tersimpan di akun`} a={awan} ket={jam(x.remote?.updatedAt) ? T`Terakhir disimpan ${jam(x.remote.updatedAt)}` : T`Dari perangkat lain`}><Tombol jenis="garis" disabled={sibuk} onClick={() => yakin || !(x.emptyCloudRecovery || x.quotaRecovery || lebih > 0) ? otak.pakaiCloud() : setYakin(true)}>{yakin ? T`Ya, ganti yang di sini` : T`Pakai yang di akun`}</Tombol></Sisi></div>
    {yakin && <p className="salahG" role="alert">{lebih > 0 ? T`Perangkat ini punya ${lebih} transaksi lebih banyak. Kalau dilanjutkan, transaksi itu hilang.` : T`Catatan di perangkat ini akan diganti. Unduh dulu cadangannya kalau masih ingin disimpan.`}</p>}
    <button type="button" className="tautan" onClick={otak.unduhCadangan}>{T`Unduh dulu cadangan perangkat ini`}</button></Sheet>
}

export function Gerbang({ otak }) { const P = { masuk: Masuk, izin: Izin, belumsiap: BelumSiap, pulih: Pulihkan, awal: Awal }[otak.tahap]; return <P otak={otak} /> }
