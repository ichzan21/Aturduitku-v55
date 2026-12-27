// Semua lembar input. App membuka salah satunya lewat buka(nama, props).
import { T } from './bahasa.js'
import { useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Copy, GripVertical, Trash2, Unlink } from 'lucide-react'
import { KAT_IN, inferIncomeCategory } from '../incomeCategory.js'
import { canonicalExpenseCategory } from '../transactionCategory.js'
import { bulat, geser, iso, pas, periodeKini, persen, rp, singkat, tgl, uangKini } from './uang.js'
import { Banyak, Cerita, Mutasi } from './catat.jsx'
import { Cek, Mata } from './cek.jsx'
import { katKe, pengaruh, riwayat, timbang, urut, jumlah } from './buku.js'
import { BAGIAN, PENYEDIA, urutHome, WARNA } from './data.js'
import { Muka, RUPA, rupa } from './kartu.jsx'
import { Analisis } from './oyen.jsx'
import { arahTx, Bar, Baris, Chip, Ikon, Isian, Kelompok, Kosong, Logo, MEREK, Nominal, Oyen, Pilih, PilihDompet, PilihIkon, Saklar, Sheet, Tanggal, Tombol, merekDari, rinci, useApp, useSeret, useUang } from './ui.jsx'

// Nominal cepat: K(1) setara 25 ribu rupiah di mata uang yang dipakai.
export const K = n => n * uangKini().unit

export const Dampak = ({ t }) => {
  const { r, s } = useApp(), { U } = useUang()
  if (!(t.jml > 0)) return null
  if (t.tipe === 'out' && !t.utang && t.tgl >= r.a && t.tgl <= r.b) { const k = r.kat.find(k => k.id === t.kat); if (k?.alokasi) { const n = bulat(k.alokasi - k.pakai - t.jml + (t.lama || 0)); return <p className={'dampak' + (n < 0 ? ' awas' : '')}>{n < 0 ? <>{T`Budget ${k.nama} akan lewat ${<b>{U(-n)}</b>}`}</> : <>{T`Sisa budget ${k.nama} jadi ${<b>{U(n)}</b>}`}</>}</p> } }
  const d = s.dompet.find(d => d.id === t.dompet); if (!d || t.tujuan) return null
  return <p className="dampak">{T`Saldo ${d.nama} jadi ${<b>{U(d.saldo + pengaruh(t, d.id) - (t.pernah || 0))}</b>}`}</p>
}

// Catatan yang dibuat fitur lain (goal, amplop, utang, impor). Nominalnya diubah dari asalnya, di sini hanya namanya.
function Rincian({ tutup, edit }) {
  const { s, act, tanya } = useApp(), { U } = useUang(), [nama, setNama] = useState(edit.ket), sendiri = edit.pasangan && ['tik', 'tim'].includes(edit.tipe), arah = arahTx(edit)
  const hapus = () => tanya({ judul: T`Hapus catatan ini?`, isi: T`Uangnya kembali ke tempat semula.`, ya: T`Hapus`, aksi: () => act({ type: 'hapus', id: edit.id }, T`Catatan dihapus`) })
  return <Sheet judul={T`Rincian transaksi`} onClose={tutup} aksi={<>{!edit.kunci && <Tombol jenis="bahaya" onClick={hapus}><Trash2 size={18} />{T`Hapus`}</Tombol>}<Tombol disabled={!nama.trim() || nama.trim() === edit.ket} onClick={() => act({ type: 'nama', id: edit.id, nama }, T`Nama transaksi diganti`) || tutup()}>{T`Simpan nama`}</Tombol></>}>
    <p className="angka">{arah === 'in' ? '+' : arah === 'out' ? '−' : ''}{U(Math.abs(edit.jml))}</p><p>{rinci(s, edit).sub}<br />{tgl(edit.tgl, true)}</p>
    <Isian label={T`Nama transaksi`}><input id="tx-nama" value={nama} maxLength={120} onChange={e => setNama(e.target.value)} /></Isian>
    {sendiri && <div className="catatG"><p>{T`Dikenali sebagai transfer antar dompetmu sendiri, jadi tidak dihitung sebagai pemasukan atau pengeluaran.`}</p><Tombol jenis="garis" onClick={() => act({ type: 'pasangan', ids: [edit.pasangan] }, T`Dihitung sebagai transaksi biasa`) || tutup()}><Unlink size={18} aria-hidden />{T`Ini bukan transfer sendiri`}</Tombol></div>}
    <small>{edit.kunci ? T`Catatan penutup ini menjaga saldomu tetap cocok, jadi tidak bisa dihapus.` : T`Nominal dan tanggalnya mengikuti fitur asalnya. Kalau salah, hapus lalu catat ulang dari sana.`}</small></Sheet>
}

function Tx({ tutup, edit, isi = {} }) {
  const { s, catat, act } = useApp(), awal = edit || isi, bayar = awal.utang && s.utang.find(u => u.id === awal.utang), terima = bayar && bayar.jenis !== 'utang'
  const [t, setT] = useState({ tipe: 'out', jml: 0, ket: '', dompet: s.aktif, kat: katKe(s, 'Makan & Minum') ?? s.kat[0]?.id ?? null, tgl: iso(), biaya: 0, masuk: '', namaKat: '', sub: '', ...awal }), [salah, setSalah] = useState(''), [adaBiaya, setAdaBiaya] = useState(!!awal.biaya)
  const set = x => { setT(v => ({ ...v, ...x })); setSalah('') }, { U } = useUang(), kats = s.katUntuk(periodeKini(s.set.mulai, t.tgl)), k = kats.find(k => k.id === t.kat), lainnya = k && canonicalExpenseCategory(k.nama) === 'Lainnya', tebakan = inferIncomeCategory(t.ket) || 'Lainnya'
  if (edit && !edit.ubah) return <Rincian {...{ tutup, edit }} />
  const kirim = e => {
    e?.preventDefault()
    if (t.jml == null || t.biaya == null) return setSalah(T`Lengkapi hitungan nominalnya.`)
    const out = t.tipe === 'out', ket = t.ket.trim() || (t.tipe === 'inves' ? s.aset.find(a => a.id === t.aset)?.nama || '' : t.tipe === 'tf' ? T`Transfer` : t.tipe === 'in' ? (t.masuk ? T(t.masuk) : T`Pemasukan`) : lainnya && t.namaKat || (k ? T(k.nama) : T`Pengeluaran`))
    const tetap = edit && edit.kat === t.kat
    const g = catat({ ...t, ket, kat: out ? k?.id ?? null : t.tipe === 'inves' ? undefined : null, namaKat: out ? (lainnya || !k || tetap ? t.namaKat : '') : t.tipe === 'in' && t.masuk === 'Lainnya' ? t.namaKat : '', sub: out && k ? t.sub : '', ke: t.tipe === 'tf' ? t.ke : undefined, biaya: t.tipe === 'tf' && adaBiaya ? t.biaya : 0, amplop: out ? t.amplop : undefined, goal: t.tujuan }, edit)
    g ? setSalah(g) : tutup()
  }
  const judul = edit ? T`Ubah transaksi` : t.tagihan ? T`Bayar tagihan` : bayar ? (terima ? T`Terima dari ${bayar.nama}` : T`Bayar ${bayar.nama}`) : { in: T`Uang masuk`, out: T`Uang keluar`, tf: T`Transfer antar dompet`, inves: T`Beli investasi` }[t.tipe], khusus = bayar || t.tagihan
  return <Sheet judul={judul} lebar={840} onClose={tutup} aksi={<>{edit && <Tombol jenis="bahaya" onClick={() => act({ type: 'hapus', id: edit.id }, T`${edit.ket} dihapus`) || tutup()}><Trash2 size={18} />{T`Hapus`}</Tombol>}{salah ? <p className="salah" role="alert">{salah}</p> : <Dampak t={{ ...t, biaya: adaBiaya ? t.biaya || 0 : 0, ...(terima ? { tipe: 'in' } : {}), ...(edit ? { lama: edit.tipe === 'out' && edit.kat === t.kat ? edit.jml : 0, pernah: pengaruh(edit, t.dompet) } : {}) }} />}<Tombol onClick={kirim}>{edit ? T`Simpan perubahan` : T`Simpan`}</Tombol></>}>
    <form className="dua" onSubmit={kirim}><div>
      {!khusus && <Pilih label={T`Jenis transaksi`} nilai={t.tipe} opsi={[['out', T`Keluar`], ['in', T`Masuk`], ['tf', T`Transfer`], ...(edit ? [] : [['inves', T`Investasi`]])]} onPilih={tipe => set({ tipe, namaKat: '', ke: t.ke || s.dompet.find(d => d.id !== t.dompet)?.id })} />}
      <Nominal tuts autoFocus={matchMedia('(pointer:fine)').matches} nilai={t.jml} onUbah={jml => set({ jml })} />
      {bayar && <p>{T`Sisanya ${<b>{U(bulat(bayar.jml - bayar.bayar))}</b>} dari ${U(bayar.jml)}.`}</p>}</div>
      <div>
        {!khusus && t.tipe !== 'tf' && <Isian label={t.tipe === 'inves' ? T`Nama investasi` : T`Catatan`}><input id="tx-ket" value={t.ket} maxLength={80} placeholder={{ in: T`Misalnya gaji bulanan`, inves: T`Misalnya emas atau reksa dana` }[t.tipe] || T`Misalnya makan siang`} onChange={e => set({ ket: e.target.value })} /></Isian>}
        {t.tipe === 'tf' && edit && <Isian label={T`Catatan`}><input id="tx-ket" value={t.ket} maxLength={80} onChange={e => set({ ket: e.target.value })} /></Isian>}
        {t.tipe === 'inves' && s.aset.length > 0 && <Kelompok label={T`Tambahkan ke aset`}><div className="chips"><Chip aktif={!t.aset} onClick={() => set({ aset: undefined })}>{T`Aset baru`}</Chip>{s.aset.map(a => <Chip key={a.id} aktif={t.aset === a.id} onClick={() => set({ aset: a.id })}>{a.nama}<small>{U(a.nilai)}</small></Chip>)}</div></Kelompok>}
        {t.tipe === 'out' && !khusus && <Kelompok label={T`Kategori`}><div className="kats">{kats.map(k => <button type="button" key={k.id} aria-pressed={k.id === t.kat} onClick={() => set({ kat: k.id, sub: '', namaKat: '' })}><Ikon n={k.ikon} />{T(k.nama)}</button>)}<button type="button" aria-pressed={!k} onClick={() => set({ kat: null, sub: '', namaKat: '' })}><Ikon n="lain" />{T`Di luar budget`}</button></div>
          {!k && <small>{T`Tetap memotong saldo dan masuk laporan, tapi tidak mengurangi jatah budget.`}</small>}</Kelompok>}
        {t.tipe === 'out' && !khusus && k?.sub.length > 0 && <Kelompok label={T`Rincian ${T(k.nama)}`}><div className="chips">{k.sub.map((x, i) => <Chip key={i} aktif={t.sub === x.nama} onClick={() => set({ sub: t.sub === x.nama ? '' : x.nama })}>{x.nama}</Chip>)}</div></Kelompok>}
        {t.tipe === 'in' && !khusus && <Kelompok label={T`Kategori pemasukan`}><div className="chips"><Chip aktif={!t.masuk} onClick={() => set({ masuk: '', namaKat: '' })}>{T`Otomatis`}<small>{T(tebakan)}</small></Chip>{KAT_IN.map(n => <Chip key={n} aktif={t.masuk === n} onClick={() => set({ masuk: n, namaKat: '' })}>{T(n)}</Chip>)}</div></Kelompok>}
        {(t.tipe === 'out' && !khusus && lainnya || t.tipe === 'in' && t.masuk === 'Lainnya') && <Isian label={T`Nama kategori`}><input id="tx-namakat" value={t.namaKat} maxLength={40} placeholder={t.tipe === 'in' ? T`Misalnya hadiah` : T`Misalnya laundry`} onChange={e => set({ namaKat: e.target.value })} /></Isian>}
        {!(t.amplop && t.tipe === 'out') && !t.tujuan && <Kelompok label={terima || t.tipe === 'in' ? T`Masuk ke` : t.tipe === 'tf' ? T`Dari` : T`Bayar pakai`}><PilihDompet nilai={t.dompet} onUbah={dompet => set({ dompet, ...(t.ke === dompet ? { ke: s.dompet.find(d => d.id !== dompet)?.id } : {}) })} /></Kelompok>}
        {terima && s.goals.length > 0 && <Kelompok label={T`Atau masukkan ke goal`}><div className="chips">{s.goals.map(g => <Chip key={g.id} aktif={t.tujuan === g.id} onClick={() => set({ tujuan: t.tujuan === g.id ? undefined : g.id })}><Ikon n={g.ikon} size={16} />{g.nama}</Chip>)}</div></Kelompok>}
        {t.tipe === 'out' && !khusus && !edit && s.amplop.length > 0 && <Kelompok label={T`Atau ambil dari amplop`}><div className="chips">{s.amplop.map(a => <Chip key={a.id} aktif={t.amplop === a.id} onClick={() => set(t.amplop === a.id ? { amplop: undefined } : { amplop: a.id, kat: a.kat ?? t.kat })}><Ikon n={a.ikon} size={16} />{a.nama}<small>{U(a.isi - a.pakai)}</small></Chip>)}</div></Kelompok>}
        {t.tipe === 'tf' && <Kelompok label={T`Ke`}><PilihDompet label={T`Dompet tujuan`} nilai={t.ke} kecuali={t.dompet} onUbah={ke => set({ ke })} />{s.dompet.length < 2 && <small>{T`Tambah dompet kedua dulu untuk bisa transfer.`}</small>}</Kelompok>}
        {t.tipe === 'tf' && (adaBiaya ? <Isian label={T`Biaya transfer`} ket={T`Dipotong dari dompet asal, di luar nominal yang dikirim.`}><Nominal label={T`Biaya transfer`} nilai={t.biaya} onUbah={biaya => set({ biaya })} /></Isian> : <button type="button" className="tautan" onClick={() => setAdaBiaya(true)}>{T`Ada biaya transfer?`}</button>)}
        <Kelompok label={T`Tanggal`}><Tanggal nilai={t.tgl} onUbah={v => set({ tgl: v })} /></Kelompok>
      </div><button hidden /></form></Sheet>
}

function Dompet({ tutup, edit }) {
  const { act, s } = useApp(), [d, setD] = useState(edit || { nama: '', tipe: JENIS[0], no: '', saldo: 0, warna: WARNA[s.dompet.length % 6] }), set = x => setD(v => ({ ...v, ...x })), rp2 = rupa(d), bank = RUPA[merekDari(d)]
  return <Sheet judul={edit ? T`Ubah dompet` : T`Tambah dompet`} onClose={tutup} aksi={<Tombol disabled={!d.nama.trim() || d.saldo == null} onClick={() => act({ type: 'simpan', di: 'dompet', item: { ...d, nama: d.nama.trim() } }, T`${d.nama} disimpan`) || tutup()}>{T`Simpan dompet`}</Tombol>}>
    <div className={rp2.className + ' muka contoh'} style={rp2.style}><Muka penuh d={{ ...d, nama: d.nama || T`Nama dompet`, saldo: d.saldo || 0 }} /></div>
    <Kelompok label={T`Jenis`}><Pilih label={T`Jenis dompet`} nilai={d.tipe} opsi={JENIS.map(k => [k, T(k)])} onPilih={tipe => set({ tipe })} /></Kelompok>
    <Isian label={T`Nama`}><input id="d-nama" value={d.nama} maxLength={24} onChange={e => set({ nama: e.target.value })} placeholder={T`Misalnya Mandiri`} /></Isian>
    {d.tipe !== 'Tunai' && <div className="chips">{Object.values(MEREK).slice(d.tipe === 'Bank' ? 0 : 9, d.tipe === 'Bank' ? 9 : 14).map(n => <Chip key={n} aktif={n === d.nama} onClick={() => set({ nama: n })}>{n}</Chip>)}</div>}
    {d.tipe !== 'Tunai' && <Isian label={T`Empat angka terakhir`} ket={T`Opsional, hanya untuk membedakan.`}><input id="d-no" inputMode="numeric" value={d.no} onChange={e => set({ no: e.target.value.replace(/\D/g, '').slice(0, 4) })} /></Isian>}
    {!edit && <Isian label={T`Saldo sekarang`}><Nominal nilai={d.saldo} onUbah={saldo => set({ saldo })} label={T`Saldo sekarang`} /></Isian>}
    <Kelompok label={T`Warna kartu`}><div className="warna">{bank && <button type="button" style={{ background: `linear-gradient(135deg,${bank[0]},${bank[1]})` }} aria-label={T`Ikut warna ${d.nama}`} aria-pressed={!d.polos} onClick={() => set({ polos: false })} />}{WARNA.map(w => <button type="button" key={w} className={'f-' + w} aria-label={T`Warna ` + w} aria-pressed={w === d.warna && (!bank || !!d.polos)} onClick={() => set({ warna: w, polos: true })} />)}</div>{bank && <small>{T`Pilihan pertama mengikuti warna ${d.nama}.`}</small>}</Kelompok></Sheet>
}
function Cocok({ tutup, id }) {
  const { s, jalan } = useApp(), d = s.dompet.find(d => d.id === id), [hari, setHari] = useState(iso()), [salah, setSalah] = useState('')
  const saldo = bulat(d.saldo - jumlah(s.tx.filter(t => t.tgl > hari), t => pengaruh(t, id))), [n, setN] = useState(saldo), beda = bulat((n ?? saldo) - saldo)
  const kirim = () => { const x = jalan({ type: 'cocok', id, nilai: n, tgl: hari }, T`Saldo ${d.nama} disesuaikan`); x.error ? setSalah(x.error) : tutup() }
  return <Sheet judul={T`Cocokkan saldo ${d.nama}`} onClose={tutup} aksi={<Tombol disabled={!beda || n == null} onClick={kirim}>{T`Sesuaikan saldo`}</Tombol>}><p>{T`Tulis saldo yang tertera di ${d.tipe === 'Tunai' ? T('dompetmu') : T('aplikasinya')}. Selisihnya dicatat sebagai koreksi, bukan pemasukan atau pengeluaran.`}</p>
    <Isian label={T`Saldo sebenarnya`}><Nominal nilai={n} onUbah={v => { setN(v); setSalah('') }} label={T`Saldo sebenarnya`} /></Isian><Kelompok label={T`Saldo pada tanggal`}><Tanggal nilai={hari} onUbah={v => { setHari(v); setSalah('') }} /></Kelompok>
    <p className="dampak">{salah || <>{hari < iso() && <>{T`Menurut catatan, saldonya ${rp(saldo)} di tanggal itu. `}</>}{beda ? <>{T`Selisih ${<b>{beda > 0 ? '+' : ''}{rp(beda)}</b>}`}</> : T`Saldo sudah cocok.`}</>}</p></Sheet>
}
function Riwayat({ tutup, id }) {
  const { s } = useApp(), { U } = useUang(), d = s.dompet.find(d => d.id === id), r = riwayat(s, id)
  return <Sheet judul={T`Riwayat ${d.nama}`} onClose={tutup} lebar={600}><p className="angka">{U(d.saldo)}</p>{r.length ? <ul className="cek">{r.map(t => <li key={t.id}><span><b>{t.ket}</b><small>{T`${tgl(t.tgl)} · saldo ${U(t.sesudah)}`}</small></span><b className={t.ubah > 0 ? 'in' : 'out'}>{t.ubah > 0 ? '+' : ''}{U(t.ubah)}</b></li>)}</ul> : <Kosong judul={T`Belum ada pergerakan`}>{T`Transaksi dari dompet ini akan muncul di sini.`}</Kosong>}</Sheet>
}

function Pindah({ tutup, tipe, id, jml = 0 }) { // nabung, pakai, isi, balik
  const { s, catat } = useApp(), am = tipe === 'isi' || tipe === 'balik', x = s[am ? 'amplop' : 'goals'].find(x => x.id === id), pakai = tipe === 'pakai'
  const [n, setN] = useState(jml), [d, setD] = useState(x.dompet ?? s.aktif), [ket, setKet] = useState(''), [salah, setSalah] = useState(''), { u, U } = useUang()
  const ada = am ? bulat(x.isi - x.pakai) : x.kumpul, masuk = tipe === 'nabung' || tipe === 'isi'
  const cepat = masuk ? (am ? [K(2), K(4), K(10), K(20)] : [K(4), K(10), K(20), K(40)]) : [pas(ada / 4), pas(ada / 2), ada].filter(Boolean)
  const kirim = () => { const g = n == null ? T`Lengkapi hitungan nominalnya.` : pakai && !ket.trim() ? T`Tulis dananya dipakai untuk apa.` : catat({ tipe, jml: n, dompet: pakai ? undefined : d, [am ? 'amplop' : 'goal']: id, ket: pakai ? ket.trim() : x.nama, tgl: iso() }); g ? setSalah(g) : tutup() }
  return <Sheet judul={{ nabung: T`Tambah dana ${x.nama}`, pakai: T`Gunakan dana ${x.nama}`, isi: T`Isi amplop ${x.nama}`, balik: T`Kembalikan dari ${x.nama}` }[tipe]} onClose={tutup} aksi={<>{salah && <p className="salah" role="alert">{salah}</p>}<Tombol onClick={kirim}>{masuk ? T`Pindahkan` : pakai ? T`Catat pemakaian` : T`Kembalikan ke dompet`}</Tombol></>}>
    <p>{T`Sekarang ada ${<b>{U(ada)}</b>}.`}</p><Nominal nilai={n} autoFocus={matchMedia('(pointer:fine)').matches} onUbah={v => { setN(v); setSalah('') }} /><div className="chips">{cepat.map((c, i) => <Chip key={i} aktif={c === n} onClick={() => setN(c)}>{!masuk && c === ada ? T`Semua` : masuk ? singkat(c) : u(c)}</Chip>)}</div>
    {pakai ? <Isian label={T`Dipakai untuk apa?`} ket={T`Uangnya sudah keluar dari dompet saat disetor, jadi saldo dompet dan budget tidak berubah.`}><input id="pakai-ket" maxLength={80} value={ket} placeholder={T`Misalnya tiket pesawat`} onChange={e => { setKet(e.target.value); setSalah('') }} /></Isian> : <Kelompok label={masuk ? T`Dari dompet` : T`Ke dompet`}><PilihDompet nilai={d} onUbah={v => { setD(v); setSalah('') }} /></Kelompok>}</Sheet>
}

// Nilai yang tersimpan selalu bahasa Indonesia, terjemahannya hanya untuk tampilan.
const GRUP = ['Kebutuhan', 'Keinginan', 'Tabungan'], JENIS = ['Bank', 'E-Wallet', 'Tunai']
const FORM = {
  amplop: { judul: 'amplop', baru: { nama: '', ikon: 'makan', isi: 0, kat: null }, ikon: 1, uang: ['isi', 'Isi pertama'] },
  goals: { judul: 'goal', baru: { nama: '', ikon: 'bintang', target: 0, kumpul: 0, tempo: geser(iso(), 180), rencana: 0 }, ikon: 1, uang: ['target', 'Target dana'], tempo: 'Ingin tercapai' },
  habit: { judul: 'kebiasaan', baru: { nama: '', ikon: 'celengan', hari: [], target: '1x per hari' }, ikon: 1 },
  aset: { judul: 'aset', baru: { nama: '', nilai: 0, ket: '', dompet: null }, uang: ['nilai', 'Perkiraan nilai'] },
  utang: { judul: 'catatan utang', baru: { nama: '', jenis: 'utang', jml: 0, bayar: 0, tempo: geser(iso(), 30), penyedia: 'Lainnya', catatan: '' }, uang: ['jml', 'Jumlah'], tempo: 'Jatuh tempo' },
  kat: { judul: 'kategori', baru: { nama: '', ikon: 'lain', grup: 'Kebutuhan', alokasi: 0, dompet: null, sub: [] }, ikon: 1, uang: ['alokasi', 'Alokasi per bulan'] },
  rutin: { judul: 'transaksi rutin', baru: { nama: '', tipe: 'out', jml: 0, masuk: '', hari: 1, aktif: true }, uang: ['jml', 'Nominal'] },
}
function Form({ tutup, di, edit, isi, ym }) {
  const { s, jalan } = useApp(), { U } = useUang(), f = FORM[di], [salah, setSalah] = useState('')
  const [x, setX] = useState(edit || { ...f.baru, ...(di === 'rutin' ? { dompet: s.aktif, kat: katKe(s, 'Tagihan & Utilitas') } : di === 'amplop' ? { dompet: s.aktif, kat: katKe(s, 'Makan & Minum') } : di === 'goals' ? { dompet: s.aktif } : di === 'utang' ? { sumber: s.aktif == null ? '' : 'd:' + s.aktif, tgl: iso() } : {}), ...isi }), set = v => { setX(o => ({ ...o, ...v })); setSalah('') }
  const beri = di === 'utang' && x.jenis !== 'utang', tanpaUang = !f.uang || (edit && (di === 'amplop' || beri)), nilai = f.uang && x[f.uang[0]], kurang = di === 'utang' && edit && x.jml < edit.bayar
  const pesan = !x.nama.trim() ? T`Isi namanya dulu.` : !tanpaUang && (nilai == null || (di !== 'kat' && !(nilai > 0))) ? T`Isi nominalnya.` : kurang ? T`Jumlah lebih kecil dari yang sudah dibayar.` : beri && !edit && !x.sumber ? T`Pilih sumber dananya dulu.` : salah
  const simpan = () => { const g = jalan({ type: 'simpan', di, ym, item: { ...x, nama: x.nama.trim() } }, T`${x.nama.trim()} disimpan`).error; g ? setSalah(g) : tutup() }
  return <Sheet judul={`${edit ? T`Ubah` : T`Tambah`} ${T(f.judul)}`} onClose={tutup} aksi={<><p className={salah ? 'salah' : 'dampak'} role={salah ? 'alert' : undefined}>{pesan}</p><Tombol disabled={!!pesan} onClick={simpan}>{T`Simpan`}</Tombol></>}>
    {di === 'utang' && !edit && <Pilih label={T`Jenis`} nilai={x.jenis} opsi={[['utang', T`Utang`], ['piutang', T`Piutang`], ['bisnis', T`Piutang bisnis`]]} onPilih={jenis => set({ jenis })} />}
    {di === 'rutin' && <Pilih label={T`Jenis`} nilai={x.tipe} opsi={[['out', T`Keluar`], ['in', T`Masuk`]]} onPilih={tipe => set({ tipe })} />}
    <Isian label={beri ? T`Dipinjam oleh` : T`Nama`}><input id="f-nama" autoFocus={matchMedia('(pointer:fine)').matches} maxLength={40} value={x.nama} onChange={e => set({ nama: e.target.value })} /></Isian>
    {di === 'utang' && x.jenis === 'utang' && <Kelompok label={T`Penyedia`}><div className="chips">{PENYEDIA.map(p => <Chip key={p} aktif={p === x.penyedia} onClick={() => set({ penyedia: p, ...(x.nama ? {} : { nama: T(p) }) })}>{T(p)}</Chip>)}</div></Kelompok>}
    {!tanpaUang && <Isian label={T(f.uang[1])}><Nominal label={T(f.uang[1])} nilai={nilai} onUbah={v => set({ [f.uang[0]]: v })} /></Isian>}
    {edit && beri && <p>{T`Nominalnya ${<b>{U(x.jml)}</b>}. Tidak bisa diubah karena uangnya sudah keluar dari sumbernya.`}</p>}
    {beri && !edit && <Kelompok label={T`Uangnya diambil dari`}><div className="chips">{s.dompet.map(d => <Chip key={d.id} aktif={x.sumber === 'd:' + d.id} onClick={() => set({ sumber: 'd:' + d.id })}><Logo d={d} size={24} />{d.nama}<small>{U(d.saldo)}</small></Chip>)}{s.goals.filter(g => g.kumpul > 0).map(g => <Chip key={'g' + g.id} aktif={x.sumber === 'g:' + g.id} onClick={() => set({ sumber: 'g:' + g.id })}><Ikon n={g.ikon} size={16} />{T`Goal ${g.nama}`}<small>{U(g.kumpul)}</small></Chip>)}</div></Kelompok>}
    {di === 'utang' && !edit && <Kelompok label={T`Tanggal mulai`}><Tanggal nilai={x.tgl} onUbah={v => set({ tgl: v })} /></Kelompok>}
    {di === 'goals' && !edit && <Isian label={T`Yang sudah terkumpul`} ket={T`Opsional. Tidak memotong saldo dompet.`}><Nominal label={T`Yang sudah terkumpul`} nilai={x.kumpul} onUbah={kumpul => set({ kumpul: kumpul ?? 0 })} /></Isian>}
    {f.tempo && <Kelompok label={T(f.tempo)}><Tanggal tempo kosong={T`Tanpa batas waktu`} nilai={x.tempo} onUbah={tempo => set({ tempo })} /></Kelompok>}
    {di === 'utang' && <Isian label={T`Keterangan`}><input id="f-cat" value={x.catatan} maxLength={120} placeholder={T`Opsional`} onChange={e => set({ catatan: e.target.value })} /></Isian>}
    {di === 'aset' && <Isian label={T`Keterangan`}><input id="f-ket" value={x.ket || ''} maxLength={120} placeholder={T`Opsional`} onChange={e => set({ ket: e.target.value })} /></Isian>}
    {di === 'aset' && !edit && <Kelompok label={T`Cara mendapatkannya`}><div className="chips"><Chip aktif={x.dompet == null} onClick={() => set({ dompet: null })}>{T`Sudah punya`}</Chip>{s.dompet.map(d => <Chip key={d.id} aktif={x.dompet === d.id} onClick={() => set({ dompet: d.id })}><Logo d={d} size={24} />{T`Beli dari ${d.nama}`}</Chip>)}</div></Kelompok>}
    {di === 'habit' && <Isian label={T`Targetnya`}><input id="f-target" value={x.target} maxLength={40} placeholder={T`Misalnya 1x per hari`} onChange={e => set({ target: e.target.value })} /></Isian>}
    {di === 'habit' && edit && <Saklar label={T`Masih dijalankan`} ket={T`Kalau dimatikan, quest ini istirahat dan riwayatnya tetap ada.`} on={x.aktif !== false} onUbah={aktif => set({ aktif })} />}
    {di === 'kat' && <Kelompok label={T`Kelompok`}><Pilih label={T`Kelompok`} nilai={x.grup} opsi={GRUP.map(k => [k, T(k)])} onPilih={grup => set({ grup })} /></Kelompok>}
    {di === 'kat' && <Kelompok label={T`Dompet sumber`}><div className="chips"><Chip aktif={x.dompet == null} onClick={() => set({ dompet: null })}>{T`Semua dompet`}</Chip></div><PilihDompet nilai={x.dompet} onUbah={dompet => set({ dompet })} /></Kelompok>}
    {(di === 'amplop' || di === 'goals') && <Kelompok label={di === 'amplop' ? T`Ambil dari dompet` : T`Dompet sumber`}><PilihDompet nilai={x.dompet} onUbah={dompet => set({ dompet })} /></Kelompok>}
    {di === 'amplop' && <Kelompok label={T`Dicatat ke kategori`}><div className="chips">{s.kat.map(k => <Chip key={k.id} aktif={k.id === x.kat} onClick={() => set({ kat: k.id })}>{T(k.nama)}</Chip>)}</div></Kelompok>}
    {di === 'rutin' && <><Isian label={T`Setiap tanggal`} ket={x.hari > 28 ? T`Di bulan yang lebih pendek, dicatat di hari terakhir.` : undefined}><select id="f-hari" value={x.hari} onChange={e => set({ hari: +e.target.value })}>{Array.from({ length: 31 }, (_, i) => <option key={i}>{i + 1}</option>)}</select></Isian><Kelompok label={T`Dompet`}><PilihDompet nilai={x.dompet} onUbah={dompet => set({ dompet })} /></Kelompok>
      {x.tipe === 'out' ? <Kelompok label={T`Kategori`}><div className="chips">{s.kat.map(k => <Chip key={k.id} aktif={k.id === x.kat} onClick={() => set({ kat: k.id })}>{T(k.nama)}</Chip>)}</div></Kelompok> : <Kelompok label={T`Kategori pemasukan`}><div className="chips"><Chip aktif={!x.masuk} onClick={() => set({ masuk: '' })}>{T`Otomatis`}</Chip>{KAT_IN.map(n => <Chip key={n} aktif={x.masuk === n} onClick={() => set({ masuk: n })}>{T(n)}</Chip>)}</div></Kelompok>}</>}
    {f.ikon && <Kelompok label={T`Ikon`}><PilihIkon nilai={x.ikon} onUbah={ikon => set({ ikon })} /></Kelompok>}</Sheet>
}
function Sub({ tutup, id, ym }) {
  const { s, jalan } = useApp(), k = (ym ? s.katUntuk(ym) : s.kat).find(k => k.id === id), [a, setA] = useState(k.sub), [salah, setSalah] = useState(''), total = jumlah(a, x => x.alokasi || 0)
  const ganti = (i, v) => { setA(a.map((x, j) => j === i ? { ...x, ...v } : x)); setSalah('') }, kembar = new Set(a.map(x => x.nama.trim().toLowerCase())).size < a.length, sah = a.every(x => x.nama.trim() && x.alokasi != null) && !kembar
  const simpan = () => { const g = jalan({ type: 'simpan', di: 'kat', ym, item: { ...k, sub: a, alokasi: Math.max(k.alokasi, total) } }, T`Rincian disimpan`).error; g ? setSalah(g) : tutup() }
  return <Sheet judul={T`Rincian ${T(k.nama)}`} onClose={tutup} lebar={640} aksi={<>{(salah || kembar) && <p className="salah" role="alert">{salah || T`Ada dua rincian dengan nama yang sama.`}</p>}<Tombol disabled={!sah} onClick={simpan}>{T`Simpan rincian`}</Tombol></>}>
    <p>{T`Pecah alokasi supaya tahu jatah tiap pos. Isi tanggal kalau itu tagihan bulanan.`}</p>{a.map((x, i) => <div className="subrow" key={i}><input id={'sub' + i} aria-label={T`Nama subkategori`} value={x.nama} placeholder={T`Nama`} maxLength={30} onChange={e => ganti(i, { nama: e.target.value })} /><Nominal label={T`Alokasi ` + x.nama} nilai={x.alokasi} onUbah={alokasi => ganti(i, { alokasi })} />
      <select aria-label={T`Tanggal tagihan ${x.nama}`} value={x.tempo || ''} onChange={e => ganti(i, { tempo: +e.target.value || null })}><option value="">{T`Tanpa tanggal`}</option>{Array.from({ length: 31 }, (_, h) => <option key={h} value={h + 1}>{T`Tanggal ${h + 1}`}</option>)}</select><button type="button" className="bulat" aria-label={T`Hapus ` + x.nama} onClick={() => setA(a.filter((_, j) => j !== i))}><Trash2 size={18} /></button></div>)}
    <Tombol jenis="garis" onClick={() => setA([...a, { nama: '', alokasi: 0, tempo: null }])}>{T`Tambah rincian`}</Tombol><p className="dampak">{T`Total rincian ${<b>{rp(total)}</b>} dari alokasi ${<b>{rp(k.alokasi)}</b>}${total > k.alokasi && T`. Alokasi akan dinaikkan mengikuti rincian`}`}</p></Sheet>
}
function Daftar({ tutup, judul, saring }) {
  const { s } = useApp(), { U } = useUang(), a = urut(s.tx.filter(saring)), out = jumlah(a.filter(t => t.tipe === 'out')), masuk = jumlah(a.filter(t => t.tipe === 'in'))
  return <Sheet judul={judul} lebar={600} onClose={tutup}>{a.length ? <><p className="dampak">{out > 0 && <>{T`Keluar ${<b>{U(out)}</b>} `}</>}{masuk > 0 && <>{T`Masuk ${<b>{U(masuk)}</b>}`}</>}</p>{a.map(t => <Baris key={t.id} t={t} tanggal />)}</> : <Kosong judul={T`Tidak ada transaksi`}>{T`Belum ada catatan untuk bagian ini.`}</Kosong>}</Sheet>
}
// Menimbang satu belanja sebelum dibeli: geser harganya, jatah harian ikut berubah.
function Timbang({ tutup }) {
  const { s, r, buka } = useApp(), { u, D } = useUang(), [p, setP] = useState(K(20)), jml = p || 0, x = timbang(r, jml), atas = Math.max(K(80), Math.ceil(Math.max(r.sisa * 1.3, r.jatah * 2) / K(2)) * K(2)), akhir = r.hariSisa === 1
  const kata = { saldo: ['think', T`Belum bisa`, T`Saldo semua dompetmu ${u(r.likuid)}, masih kurang ${u(jml - r.likuid)}.`], lewat: ['think', T`Saldonya cukup, budgetnya tidak`, T`Budget periode ini akan lewat ${u(-x.sisa)}. Kalau tidak mendesak, jadikan goal dulu.`], ketat: ['guide', T`Bisa, tapi hari berikutnya ketat`, akhir ? T`Sisa budget setelahnya ${u(x.sisa)}.` : T`Jatahmu tinggal ${u(x.jatah)} per hari untuk ${x.hari} hari.`], aman: ['cheer', T`Boleh, masih aman`, akhir ? T`Sisa budget setelahnya ${u(x.sisa)}.` : T`Jatahmu masih ${u(x.jatah)} per hari untuk ${x.hari} hari.`], tanpa: ['save', T`Saldonya cukup`, T`Atur budget dulu supaya dampaknya ke jatah harian kelihatan.`] }[x.st]
  const catat = <Tombol jenis={x.st === 'aman' || x.st === 'tanpa' ? 'utama' : 'garis'} disabled={!jml || x.st === 'saldo'} onClick={() => buka('tx', { isi: { tipe: 'out', jml, dompet: s.aktif } })}>{T`Catat belanja`}</Tombol>, goal = <Tombol jenis={x.st === 'aman' || x.st === 'tanpa' ? 'garis' : 'utama'} disabled={!jml} onClick={() => buka('form', { di: 'goals', isi: { target: jml } })}>{T`Jadikan goal`}</Tombol>, maks = Math.max(x.biasa, 1)
  return <Sheet judul={T`Boleh beli?`} kelas="timbang" onClose={tutup} aksi={<>{goal}{catat}</>}>
    <div className={'sapa v-' + x.st} role="status"><Oyen gaya={kata[0]} key={kata[0]} className="lompat2" /><p><b>{kata[1]}</b>{kata[2]}</p></div>
    <Isian label={T`Harganya`}><Nominal label={T`Harganya`} nilai={p} onUbah={setP} /></Isian>
    <input type="range" aria-label={T`Geser harga`} aria-valuetext={rp(jml)} min="0" max={atas} step={atas / 100} value={Math.min(jml, atas)} onChange={e => setP(bulat(+e.target.value))} />
    {r.alokasi > 0 && !akhir && <><h3>{T`Jatah per hari mulai besok`}</h3><div className="banding"><div><span>{T`Kalau tidak beli`}</span><Bar n={x.biasa / maks * 100} warna="var(--ink2)" /><b>{D(x.biasa)}</b></div><div><span>{T`Kalau beli`}</span><Bar n={x.st === 'lewat' ? 0 : x.jatah / maks * 100} warna={x.st === 'aman' ? 'var(--c3)' : 'var(--c2)'} /><b>{D(x.jatah)}</b></div></div></>}</Sheet>
}
function Cicilan({ tutup }) {
  const [p, setP] = useState(K(240)), [b, setB] = useState(2), [n, setN] = useState(12), { r } = useApp()
  const bunga = pas((p || 0) * b / 100 * n), per = pas(((p || 0) + bunga) / n), porsi = r.masuk ? per / r.masuk * 100 : null
  return <Sheet judul={T`Kalkulator cicilan`} onClose={tutup}><Isian label={T`Harga atau pinjaman`}><Nominal nilai={p} onUbah={setP} label={T`Harga atau pinjaman`} /></Isian>
    <Isian label={T`Bunga flat ${persen(b, 2)} per bulan`}><input id="c-bunga" type="range" min="0" max="5" step="0.05" value={b} onChange={e => setB(+e.target.value)} /></Isian>
    <Isian label={T`Tenor ${n} bulan`}><input id="c-tenor" type="range" min="1" max="36" value={n} onChange={e => setN(+e.target.value)} /></Isian>
    <p className="angka">{rp(per)}<small>{T` per bulan`}</small></p><Bar n={(p || 0) / ((p || 0) + bunga || 1) * 100} /><p>{T`Total dibayar ${<b>{rp((p || 0) + bunga)}</b>}, termasuk bunga ${<b>{rp(bunga)}</b>}.${porsi != null && T` Cicilan ini memakai ${persen(porsi)} pemasukan bulan ini.`}`}</p></Sheet>
}
function Salin({ tutup, judul, teks, ket }) {
  const [ok, setOk] = useState(''), ref = useRef()
  return <Sheet judul={judul} lebar={640} onClose={tutup} aksi={<><p className="dampak" role="status">{ok}</p><Tombol onClick={() => navigator.clipboard.writeText(teks).then(() => setOk(T`Tersalin`), () => { ref.current.select(); setOk(T`Tekan Ctrl+C untuk menyalin`) })}><Copy size={18} />{T`Salin`}</Tombol></>}>{ket && <p>{ket}</p>}<textarea id="salin" ref={ref} rows={12} readOnly value={teks} aria-label={judul} /></Sheet>
}
function Tanya({ tutup, judul, isi, ya, aksi, dompet }) {
  const { s } = useApp(), [d, setD] = useState(s.aktif)
  return <Sheet judul={judul} onClose={tutup} aksi={<><Tombol jenis="garis" onClick={tutup}>{T`Batal`}</Tombol><Tombol jenis="bahaya" onClick={() => { tutup(); aksi(d) }}>{ya}</Tombol></>}><p>{isi}</p>{dompet && <Kelompok label={T`Kembalikan dana ke`}><PilihDompet nilai={d} onUbah={setD} /></Kelompok>}</Sheet>
}
function Susun({ tutup }) {
  const { s, act } = useApp(), a = urutHome(s), pasang = b => act({ type: 'set', set: { urut: b } }), pindah = (k, i) => { const b = a.filter(x => x !== k); b.splice(i, 0, k); pasang(b) }, seret = useSeret((k, ke) => pindah(k, a.indexOf(ke)))
  return <Sheet judul={T`Atur urutan dashboard`} onClose={tutup} aksi={<><Tombol jenis="garis" onClick={() => pasang(null)}>{T`Urutan awal`}</Tombol><Tombol onClick={tutup}>{T`Selesai`}</Tombol></>}><p>{T`Seret pegangannya atau pakai panah. Tidak ada yang dihapus, hanya urutannya yang berubah.`}</p>
    <ol className="susun">{a.map((k, i) => <li key={k} data-tujuan={k}><span className="pegang" {...seret(k)}><GripVertical size={20} aria-hidden /></span><b>{T(BAGIAN[k])}</b><button type="button" className="bulat" aria-label={T`Naikkan ${T(BAGIAN[k])}`} disabled={!i} onClick={() => pindah(k, i - 1)}><ArrowUp size={18} /></button><button type="button" className="bulat" aria-label={T`Turunkan ${T(BAGIAN[k])}`} disabled={i === a.length - 1} onClick={() => pindah(k, i + 1)}><ArrowDown size={18} /></button></li>)}</ol></Sheet>
}
export const LEMBAR = { susun: Susun, analisis: Analisis, tx: Tx, impor: Banyak, mutasi: Mutasi, cerita: Cerita, cek: Cek, mata: Mata, dompet: Dompet, cocok: Cocok, riwayat: Riwayat, pindah: Pindah, form: Form, sub: Sub, daftar: Daftar, cicilan: Cicilan, timbang: Timbang, salin: Salin, tanya: Tanya }
