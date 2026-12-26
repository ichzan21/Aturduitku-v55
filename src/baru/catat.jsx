// Cara mencatat selain formulir: cerita (suara atau ketik), banyak baris, dan mutasi bank.
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, Check, FileText, Mic, Square, Trash2 } from 'lucide-react'
import { bhs, T } from './bahasa.js'
import { adaHari, baca, iso, misal, pecah, tgl, tglKecil, uangKini } from './uang.js'
import { jumlah, katKe, periksa, tebak, terap } from './buku.js'
import { lakukan } from './pembukuan.js'
import { bacaBerkas, dompetBaru, dompetUntuk, laporanTerakhir, susunImpor, tandai } from './impor/mutasi.js'
import { Chip, Ikon, Isian, Kelompok, Logo, Oyen, Pilih, PilihDompet, Sheet, Tombol, pilihId, rinci, useApp, useUang } from './ui.jsx'

// Beberapa transaksi dalam satu cerita. Hari yang disebut di awal berlaku sampai ada hari lain.
const uraikan = (teks, s) => { let hari; return pecah(teks).map(p => { const b = tebak(s, p, hari); if (adaHari(p)) hari = b.tgl; return b }) }
// Diperiksa berurutan, supaya dua transfer dari dompet yang sama tidak melewati saldonya.
const cekUrut = (s, a) => { let x = s; return a.map(t => { const g = periksa(x, t); if (!g) x = terap(x, t); return g }) }

// Aturan keamanan situs bisa menutup mikrofon. Bila begitu, tombol suaranya tidak ditampilkan sama sekali.
const Dengar = typeof window !== 'undefined' && document.featurePolicy?.allowsFeature?.('microphone') !== false && (window.SpeechRecognition || window.webkitSpeechRecognition)
export function Cerita({ tutup, awal = '' }) {
  const { s, act, buka } = useApp(), { U } = useUang(), [q, setQ] = useState(awal), [nyala, setNyala] = useState(false), [denyut, setDenyut] = useState(0), [salah, setSalah] = useState(''), [buang, setBuang] = useState([]), mesin = useRef(null)
  const semua = useMemo(() => q.trim() ? uraikan(q, s) : [], [q, s]), a = semua.filter((_, i) => !buang.includes(i)), g = cekUrut(s, a), sah = a.filter((_, i) => !g[i])
  const henti = () => { mesin.current?.stop(); setNyala(false) }
  useEffect(() => () => mesin.current?.abort(), [])
  const mulai = () => {
    if (nyala) return henti()
    const m = new Dengar(), dasar = q.trim() ? q.trim() + (/[,.;]$/.test(q.trim()) ? ' ' : ', ') : ''; mesin.current = m
    m.lang = bhs === 'en' ? 'en-US' : 'id-ID'; m.interimResults = true; m.continuous = true
    m.onresult = e => { setQ(dasar + [...e.results].map(r => r[0].transcript.trim()).join(', ')); setDenyut(n => n + 1) }
    m.onerror = e => { setNyala(false); if (e.error !== 'aborted') setSalah({ 'not-allowed': T`Mikrofon belum diizinkan. Izinkan di browser, atau ketik saja ceritanya.`, 'service-not-allowed': T`Mikrofon belum diizinkan. Izinkan di browser, atau ketik saja ceritanya.`, 'no-speech': T`Belum terdengar apa-apa. Coba lagi lebih dekat ke mikrofon.`, network: T`Pengenal suara butuh internet. Ketik saja ceritanya di bawah.` }[e.error] || T`Suaranya gagal dibaca. Ketik saja ceritanya di bawah.`) }
    m.onend = () => setNyala(false)
    try { m.start(); setSalah(''); setNyala(true); setBuang([]) } catch { setSalah(T`Suaranya gagal dibaca. Ketik saja ceritanya di bawah.`) }
  }
  const simpan = () => { henti(); act({ type: 'banyak', tx: sah }, T`${sah.length} transaksi dicatat`) || tutup() }
  return <Sheet judul={T`Cerita ke Oyen`} kelas="cerita" lebar={620} onClose={tutup} aksi={<Tombol disabled={!sah.length} onClick={simpan}>{sah.length > 1 ? T`Simpan ${sah.length} transaksi` : T`Simpan`}</Tombol>}>
    <div className={'corong' + (nyala ? ' nyala' : '')}>
      {!Dengar ? <Oyen gaya={sah.length ? 'cheer' : 'wave'} /> : <button type="button" aria-pressed={nyala} aria-label={nyala ? T`Berhenti mendengar` : T`Mulai bicara`} onClick={mulai}>{nyala && <><i key={'a' + denyut} /><i key={'b' + denyut} /></>}<Oyen gaya={nyala ? 'think' : sah.length ? 'cheer' : 'wave'} /><span>{nyala ? <Square size={18} fill="currentColor" /> : <Mic size={22} />}</span></button>}
      <p role="status">{salah || (nyala ? T`Oyen mendengarkan. Ketuk lagi kalau sudah.` : Dengar ? T`Ketuk Oyen, lalu ceritakan belanjamu.` : T`Tulis beberapa belanja sekaligus. Oyen yang memisahkan.`)}</p></div>
    <textarea id="cerita" aria-label={T`Ceritamu`} rows={2} value={q} onChange={e => { setQ(e.target.value); setBuang([]); setSalah('') }} placeholder={T`Kemarin kopi ${misal(25)} pakai gopay, terus bensin ${misal(50)}`} />
    {a.length > 0 && <ul className="petik">{semua.map((t, i) => { if (buang.includes(i)) return null; const e = g[a.indexOf(t)], d = s.dompet.find(d => d.id === t.dompet), k = s.kat.find(k => k.id === t.kat); return <li key={i} className={'f-' + (d?.warna || 'abu') + (e ? ' x' : '')}>
      <span className="ik">{k ? <Ikon n={k.ikon} /> : t.tipe === 'in' ? <ArrowDownLeft size={20} /> : <ArrowUpRight size={20} />}</span><span className="nm"><b>{t.ket}</b><small>{e || `${rinci(s, t).sub}, ${tglKecil(t.tgl)}`}</small></span><b>{t.jml ? (t.tipe === 'in' ? '+' : t.tipe === 'out' ? '−' : '') + U(t.jml) : ''}</b>
      {semua.length === 1 ? <button type="button" className="tautan" onClick={() => { henti(); buka('tx', { isi: t }) }}>{T`Ubah`}</button> : <button type="button" className="bulat" aria-label={T`Buang ${t.ket}`} onClick={() => setBuang([...buang, i])}><Trash2 size={18} /></button>}</li> })}</ul>}
    {Dengar && <small>{T`Suaramu diubah jadi tulisan oleh layanan bawaan browser, yang bisa mengirimkannya ke server pembuat browser itu.`}</small>}</Sheet>
}

export function Banyak({ tutup }) {
  const { s, act, buka } = useApp(), [t, setT] = useState(''), { U } = useUang()
  const a = useMemo(() => t.split('\n').filter(x => x.trim()).slice(0, 200).flatMap(x => {
    const c = x.split(/[;\t]/).map(v => v.trim().replace(/^"|"$/g, '')), m = c[0].match(/^(\d{4})-(\d{2})-(\d{2})$|^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/)
    if (m && c.length >= 3) { const d = m[1] ? c[0] : `${m[6]}-${m[5].padStart(2, '0')}-${m[4].padStart(2, '0')}`, keluar = /^\s*[-−]/.test(c[2]), b = tebak(s, c[1] + ' 1000'), n = baca('x ' + c[2].replace(/[-−]/g, '').replace(/[.,]00$/, uangKini().digit ? '$&' : ''), []); return [{ ...b, tipe: keluar ? 'out' : 'in', ke: undefined, kat: keluar ? b.kat ?? katKe(s, 'Lainnya') : null, ket: c[1], tgl: d, jml: n.jml }] }
    return uraikan(x, s)
  }), [t, s]), kini = iso(), g = cekUrut(s, a).map((e, i) => !/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(a[i].tgl) ? T`Tanggal tidak terbaca` : a[i].tgl > kini ? T`Tanggal di masa depan` : e), sah = a.filter((_, i) => !g[i])
  return <Sheet judul={T`Catat banyak sekaligus`} lebar={760} onClose={tutup} aksi={<Tombol disabled={!sah.length} onClick={() => { act({ type: 'banyak', tx: sah }, T`${sah.length} transaksi dicatat`) || tutup() }}>{sah.length ? T`Simpan ${sah.length} transaksi` : T`Belum ada yang bisa disimpan`}</Tombol>}>
    <Isian label={T`Satu transaksi per baris`} ket={T`Bisa kalimat biasa, atau urutan tanggal; keterangan; nominal (minus berarti keluar).`}><textarea id="impor" rows={6} value={t} onChange={e => setT(e.target.value)} placeholder={T`kopi ${misal(25)} gopay kemarin
bensin ${misal(50)} cash
2026-12-20; Bayar parkir; -5000`} /></Isian>
    <Tombol jenis="garis" onClick={() => buka('mutasi')}><FileText size={18} />{T`Punya mutasi PDF atau CSV?`}</Tombol>
    <ul className="cek">{a.map((b, i) => <li key={i} className={g[i] ? 'x' : ''}><span><b>{b.ket}</b><small>{g[i] || `${tgl(b.tgl)} · ${rinci(s, b).sub}`}</small></span><b>{b.jml ? (b.tipe === 'in' ? '+' : b.tipe === 'out' ? '−' : '') + U(b.jml) : ''}</b></li>)}</ul></Sheet>
}

const pesanGagal = e => ({
  UANG_BEDA: T`Berkas ini memakai ${e.asing}, sedangkan catatanmu memakai ${uangKini().kode}. Ganti mata uang dulu di Setting supaya nominalnya tidak salah dibaca.`,
  TOTAL_BEDA: T`Jumlah transaksi yang terbaca tidak sama dengan ringkasan dari bank, jadi tidak ada yang dicatat. Coba unduh ulang mutasinya, atau pakai versi CSV.`,
  KOSONG: T`Tidak ada transaksi yang terbaca. Pastikan ini mutasi asli dari aplikasi bank.`, BESAR: T`Berkasnya terlalu besar. Batasnya 20 MB.`, JENIS: T`Pakai berkas PDF atau CSV dari bank atau e-wallet.`,
  PDF_IMAGE_ONLY: T`PDF ini berupa foto atau hasil pindai, jadi tulisannya tidak bisa dibaca. Unduh mutasi langsung dari aplikasi bank.`, PDF_TOO_LONG: T`PDF-nya terlalu panjang. Batasnya 120 halaman.`,
})[e.code || e.message] || T`Berkas ini gagal dibaca. Mungkin rusak atau formatnya belum dikenali.`
export function Mutasi({ tutup }) {
  const { s, act, jalan, buka, otak, kini } = useApp(), { u, U } = useUang(), ref = useRef(), lapor = () => buka('salin', { judul: T`Laporan untuk perbaikan`, ket: T`Nama dan nominal sudah disamarkan, tanggal tetap. Baca dulu sebelum mengirimnya.`, teks: laporanTerakhir() }), [f, setF] = useState(null), [sandi, setSandi] = useState(null), [ketik, setKetik] = useState(''), [salah, setSalah] = useState(''), [sibuk, setSibuk] = useState(false), [m, setM] = useState(null), [ke, setKe] = useState(s.aktif), [ubahan, setUbahan] = useState({}), [saring, setSaring] = useState('semua'), [patok, setPatok] = useState(true), [atas, setAtas] = useState(false)
  const olah = async (f, kunci = '') => {
    setSibuk(true); setSalah(''); setF(f)
    try { const h = await bacaBerkas(f, kunci), d = dompetUntuk(s, h.penyedia); setM(h); setKe(d ?? (dompetBaru(h.penyedia) ? 'baru' : s.aktif)); setUbahan({}); setSandi(null) }
    catch (e) { const p = { PASSWORD_REQUIRED: 'perlu', PASSWORD_INVALID: 'salah' }[e.code]; if (p) { setSandi(p); if (p === 'salah') setSalah(T`Kata sandinya tidak cocok.`) } else { setSandi(null); setSalah(pesanGagal(e)) } }
    setSibuk(false); setKetik('')
  }
  const pilih = <input ref={ref} id="berkas-mutasi" type="file" hidden accept=".pdf,.csv,.txt,application/pdf,text/csv" onChange={e => { const f = e.target.files[0]; e.target.value = ''; if (f) olah(f) }} />
  if (!m) return <Sheet judul={T`Impor mutasi bank`} lebar={620} onClose={tutup} aksi={sandi && <Tombol disabled={!ketik || sibuk} onClick={() => olah(f, ketik)}>{T`Buka PDF`}</Tombol>}>{pilih}
    <button type="button" className={'jatuh' + (atas ? ' atas2' : '')} disabled={sibuk} onClick={() => ref.current.click()} onDragOver={e => { e.preventDefault(); setAtas(true) }} onDragLeave={() => setAtas(false)} onDrop={e => { e.preventDefault(); setAtas(false); const f = e.dataTransfer.files[0]; if (f) olah(f) }}><Oyen gaya={sibuk ? 'think' : 'guide'} /><b>{sibuk ? T`Oyen sedang membaca…` : f ? f.name : T`Pilih PDF atau CSV mutasi`}</b><small>{sibuk ? T`PDF panjang butuh beberapa detik.` : T`Atau seret berkasnya ke sini.`}</small></button>
    {sibuk && <div className="rangka" aria-hidden>{[0, 1, 2, 3].map(i => <div key={i}><i /><span><i /><i /></span><i /></div>)}</div>}
    {salah && <p className="salah" role="alert">{salah}</p>}{salah && !sandi && laporanTerakhir() && <Tombol jenis="garis" onClick={lapor}>{T`Buat laporan untuk perbaikan`}</Tombol>}
    {sandi && <form onSubmit={e => { e.preventDefault(); if (ketik) olah(f, ketik) }}><Isian label={T`Kata sandi PDF`} ket={T`Biasanya tanggal lahir atau kode dari bank. Tidak disimpan.`}><input id="sandi-pdf" type="password" autoComplete="off" autoFocus value={ketik} onChange={e => setKetik(e.target.value)} /></Isian></form>}
    <p>{T`Berkas dibaca di perangkat ini dan tidak dikirim ke mana pun. Kamu bisa memeriksa semua barisnya sebelum dicatat.`}</p><small>{T`Format yang dikenali: BCA, Mandiri, BNI, BRI, BSI, CIMB, Jenius, Permata, BTN, GoPay, OVO, DANA, dan ShopeePay. Bank lain dicoba dibaca dengan pola umum.`}</small></Sheet>

  const baru = ke === 'baru' ? dompetBaru(m.penyedia) : null, d = s.dompet.find(d => d.id === ke), status = baru ? m.baris.map(() => 'baru') : tandai(s, ke, m.baris)
  const baris = m.baris.map((b, i) => ({ ...b, kat: b.namaKat ? katKe(s, b.namaKat) : null, i, st: status[i], ikut: status[i] === 'baru' && !b.ragu, ...ubahan[i] })), ikut = baris.filter(b => b.ikut), set = (i, v) => setUbahan(o => ({ ...o, [i]: { ...o[i], ...v } }))
  const masuk = jumlah(ikut.filter(b => b.tipe === 'in')), keluar = jumlah(ikut.filter(b => b.tipe === 'out')), sampai = m.baris.map(b => b.tgl).sort().at(-1), kembar = status.filter(x => x !== 'baru').length, ragu = baris.filter(b => b.ragu && !b.ikut).length
  const tampil = baris.filter(b => saring === 'semua' || (saring === 'cek' ? b.ragu || b.st !== 'baru' : b.tipe === saring)), bersih = ikut.map(({ i, st, ikut, ...b }) => b), pakaiAkhir = m.akhir != null && patok
  const perintah = susunImpor(s, { dompet: ke, baru, penyedia: m.penyedia, baris: bersih, awal: m.awal, akhir: pakaiAkhir ? m.akhir : null, sampai }), hasil = (ikut.length || pakaiAkhir) && (baru || d) ? lakukan(otak.data, perintah, { kini }) : null, info = hasil?.info
  const simpan = () => {
    const x = jalan(perintah, i => i.pasangan ? T`${i.masuk} transaksi dicatat, ${i.pasangan} pasang transfer antar dompetmu dikenali` : T`${i.masuk} transaksi dari mutasi dicatat`)
    if (x.error) return setSalah(x.error)
    act({ type: 'atur', nilai: { aktif: x.info.dompet } }); tutup()
  }
  return <Sheet judul={T`Mutasi ${m.penyedia || f.name}`} lebar={840} onClose={tutup} aksi={<><p className="dampak">{salah || hasil?.error || (info && <>{T`Saldo ${(baru || d).nama} jadi ${<b>{U(Number(hasil.state.dompet.find(x => x.id === info.dompet).saldo))}</b>}`}</>)}</p><Tombol jenis="garis" onClick={() => { setM(null); setF(null) }}>{T`Berkas lain`}</Tombol><Tombol disabled={!ikut.length || !info} onClick={simpan}>{ikut.length ? T`Catat ${ikut.length} transaksi` : T`Belum ada yang dipilih`}</Tombol></>}>
    <div className="angka4 tiga3"><div><span>{T`Terbaca`}</span><b>{m.baris.length}</b><small>{T`${tgl(m.baris.map(b => b.tgl).sort()[0])} sampai ${tgl(sampai)}`}</small></div><div><span>{T`Masuk`}</span><b>{u(masuk)}</b></div><div><span>{T`Keluar`}</span><b>{u(keluar)}</b></div></div>
    <Kelompok label={T`Masukkan ke dompet`}>{dompetBaru(m.penyedia) && !dompetUntuk(s, m.penyedia) && <div className="chips"><Chip aktif={ke === 'baru'} onClick={() => { setKe('baru'); setUbahan({}) }}><Logo d={dompetBaru(m.penyedia)} size={24} />{T`Dompet baru: ${m.penyedia}`}</Chip></div>}<PilihDompet nilai={ke} onUbah={v => { setKe(v); setUbahan({}) }} /></Kelompok>
    {m.akhir != null && <label className="centang"><input type="checkbox" checked={patok} onChange={e => setPatok(e.target.checked)} /><span><b>{T`Samakan dengan saldo akhir dari bank`}</b><small>{T`${U(m.akhir)} per ${tgl(sampai)}.${pakaiAkhir && info?.koreksi ? T` Selisih ${U(Math.abs(info.koreksi))} dicatat sebagai penyesuaian, bukan belanja.` : ''}`}</small></span></label>}
    {(kembar > 0 || ragu > 0) && <p className="dampak">{T`${kembar > 0 && T`${kembar} baris sepertinya sudah dicatat. `}${ragu > 0 && T`${ragu} baris belum jelas masuk atau keluarnya. `}Semuanya belum dipilih, silakan periksa.`}</p>}
    <Pilih kecil label={T`Saring baris`} nilai={saring} onPilih={setSaring} opsi={[['semua', T`Semua`], ['out', T`Keluar`], ['in', T`Masuk`], ...(kembar || ragu ? [['cek', T`Perlu dicek`]] : [])]} />
    <ul className="mutasi">{tampil.slice(0, 400).map(b => <li key={b.i} className={b.ikut ? '' : 'x'}><button type="button" role="checkbox" aria-checked={b.ikut} aria-label={T`Ikutkan ${b.ket}`} onClick={() => set(b.i, { ikut: !b.ikut })}><Check size={16} strokeWidth={3} /></button>
      <span className="nm"><b title={b.ket}>{b.ket}</b><small>{tgl(b.tgl)}{b.st === 'ada' && T` · sudah pernah diimpor`}{b.st === 'mirip' && T` · mungkin sudah dicatat`}{b.ragu && T` · cek arahnya`}</small></span>
      {b.tipe === 'out' && <select aria-label={T`Kategori ${b.ket}`} value={b.kat ?? ''} onChange={e => set(b.i, { kat: pilihId(s.kat, e.target.value) })}><option value="">{T`Di luar budget`}</option>{s.kat.map(k => <option key={k.id} value={k.id}>{k.nama}</option>)}</select>}
      <button type="button" className={'arah ' + b.tipe} aria-label={b.tipe === 'in' ? T`Masuk. Ketuk untuk jadikan keluar` : T`Keluar. Ketuk untuk jadikan masuk`} onClick={() => set(b.i, { tipe: b.tipe === 'in' ? 'out' : 'in', kat: b.tipe === 'in' ? katKe(s, 'Lainnya') : null, ikut: true })}>{b.tipe === 'in' ? '+' : '−'}{U(b.jml)}</button></li>)}</ul>{tampil.length > 400 && <small>{T`${tampil.length - 400} baris lain tidak ditampilkan di sini, tetapi tetap ikut.`}</small>}<button type="button" className="tautan" onClick={lapor}>{T`Ada yang salah baca? Buat laporan`}</button></Sheet>
}
