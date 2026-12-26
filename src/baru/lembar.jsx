// Semua lembar input. App membuka salah satunya lewat buka(nama, props).
import { T } from './bahasa.js'
import { useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Copy, GripVertical, Trash2 } from 'lucide-react'
import { bulat, geser, iso, pas, persen, rp, tgl, uangKini } from './uang.js'
import { Banyak, Cerita, Mutasi } from './catat.jsx'
import { Cek, Mata } from './cek.jsx'
import { pengaruh, riwayat, urut, jumlah } from './buku.js'
import { adminkah, BAGIAN, PENYEDIA, rapiEmail, urutHome, WARNA } from './data.js'
import { Muka, RUPA, rupa } from './kartu.jsx'
import { Analisis } from './oyen.jsx'
import { Bar, Baris, Chip, Ikon, Isian, Kalender, Kelompok, Kosong, Logo, MEREK, Nominal, Pilih, PilihDompet, PilihIkon, Sheet, Tanggal, Tombol, merekDari, rinci, useApp, useSeret, useUang } from './ui.jsx'

// Nominal cepat: K(1) setara 25 ribu rupiah di mata uang yang dipakai.
export const K = n => n * uangKini().unit

export const Dampak = ({ t }) => {
  const { r, s } = useApp(), { U } = useUang()
  if (!(t.jml > 0)) return null
  if (t.tipe === 'out' && t.tgl >= r.a && t.tgl <= r.b) { const k = r.kat.find(k => k.id === t.kat); if (k?.alokasi) { const n = k.alokasi - k.pakai - t.jml + (t.lama || 0); return <p className={'dampak' + (n < 0 ? ' awas' : '')}>{n < 0 ? <>{T`Budget ${k.nama} akan lewat ${<b>{U(-n)}</b>}`}</> : <>{T`Sisa budget ${k.nama} jadi ${<b>{U(n)}</b>}`}</>}</p> } }
  const d = s.dompet.find(d => d.id === t.dompet); if (!d) return null
  return <p className="dampak">{T`Saldo ${d.nama} jadi ${<b>{U(d.saldo + pengaruh(t, d.id) - (t.pernah || 0))}</b>}`}</p>
}

function Tx({ tutup, edit, isi = {}, }) {
  const { s, catat, act, tanya } = useApp(), dasar = edit || isi
  const [t, setT] = useState({ tipe: 'out', jml: 0, ket: '', dompet: s.aktif, kat: 1, tgl: iso(), ...dasar }), [salah, setSalah] = useState('')
  const set = x => { setT(v => ({ ...v, ...x })); setSalah('') }, { U } = useUang()
  if (edit && !['in', 'out', 'tf'].includes(edit.tipe)) return <Sheet judul={edit.ket || T`Rincian`} onClose={tutup} aksi={<Tombol jenis="bahaya" onClick={() => tanya({ judul: T`Hapus catatan ini?`, isi: T`Uangnya kembali ke tempat semula.`, ya: T`Hapus`, aksi: () => act({ type: 'hapus', id: edit.id }, T`Catatan dihapus`) })}><Trash2 size={18} />{T`Hapus catatan`}</Tombol>}><p className="angka">{U(Math.abs(edit.jml))}</p><p>{rinci(s, edit).sub}<br />{tgl(edit.tgl, true)}</p></Sheet>
  const kirim = e => {
    e?.preventDefault()
    if (t.jml == null) return setSalah(T`Lengkapi hitungan nominalnya.`)
    const bersih = { ...t, ket: t.ket.trim() || (t.tipe === 'tf' ? T`Transfer` : t.tipe === 'in' ? T`Pemasukan` : s.kat.find(k => k.id === t.kat)?.nama || T`Pengeluaran`), kat: t.tipe === 'out' ? t.kat : null, ke: t.tipe === 'tf' ? t.ke : undefined, amplop: t.tipe === 'out' ? t.amplop : undefined }
    const g = catat(bersih, edit); g ? setSalah(g) : tutup()
  }
  return <Sheet judul={edit ? T`Ubah transaksi` : { in: T`Uang masuk`, out: T`Uang keluar`, tf: T`Transfer antar dompet` }[t.tipe]} lebar={840} onClose={tutup} aksi={<>{edit && <Tombol jenis="bahaya" onClick={() => { act({ type: 'hapus', id: edit.id }, T`${edit.ket} dihapus`); tutup() }}><Trash2 size={18} />{T`Hapus`}</Tombol>}{salah ? <p className="salah" role="alert">{salah}</p> : <Dampak t={{ ...t, ...(edit ? { lama: edit.tipe === 'out' && edit.kat === t.kat ? edit.jml : 0, pernah: pengaruh(edit, t.dompet) } : {}) }} />}<Tombol onClick={kirim}>{edit ? T`Simpan perubahan` : T`Simpan`}</Tombol></>}>
    <form className="dua" onSubmit={kirim}><div>
      {!t.utang && <Pilih label={T`Jenis transaksi`} nilai={t.tipe} opsi={[['out', T`Keluar`], ['in', T`Masuk`], ['tf', T`Transfer`]]} onPilih={tipe => set({ tipe, kat: t.kat || 1, ke: t.ke || s.dompet.find(d => d.id !== t.dompet)?.id })} />}
      <Nominal tuts autoFocus={matchMedia('(pointer:fine)').matches} nilai={t.jml} onUbah={jml => set({ jml })} /></div>
      <div>
        {t.tipe !== 'tf' && <Isian label={T`Catatan`}><input id="tx-ket" value={t.ket} maxLength={80} placeholder={t.tipe === 'in' ? T`Misalnya gaji bulanan` : T`Misalnya makan siang`} onChange={e => set({ ket: e.target.value })} /></Isian>}
        {t.tipe === 'out' && <Kelompok label={T`Kategori`}><div className="kats">{s.kat.map(k => <button type="button" key={k.id} aria-pressed={k.id === t.kat} onClick={() => set({ kat: k.id })}><Ikon n={k.ikon} />{k.nama}</button>)}</div></Kelompok>}
        {!t.amplop && <Kelompok label={t.tipe === 'in' ? T`Masuk ke` : t.tipe === 'tf' ? T`Dari` : T`Bayar pakai`}><PilihDompet nilai={t.dompet} onUbah={dompet => set({ dompet, ...(t.ke === dompet ? { ke: s.dompet.find(d => d.id !== dompet)?.id } : {}) })} /></Kelompok>}
        {t.tipe === 'out' && !t.utang && s.amplop.length > 0 && <Kelompok label={T`Atau ambil dari amplop`}><div className="chips">{s.amplop.map(a => <Chip key={a.id} aktif={t.amplop === a.id} onClick={() => set(t.amplop === a.id ? { amplop: undefined } : { amplop: a.id, kat: a.kat || t.kat })}><Ikon n={a.ikon} size={16} />{a.nama}<small>{U(a.isi - a.pakai)}</small></Chip>)}</div></Kelompok>}
        {t.tipe === 'tf' && <Kelompok label={T`Ke`}><PilihDompet label={T`Dompet tujuan`} nilai={t.ke} kecuali={t.dompet} onUbah={ke => set({ ke })} />{s.dompet.length < 2 && <small>{T`Tambah dompet kedua dulu untuk bisa transfer.`}</small>}</Kelompok>}
        <Kelompok label={T`Tanggal`}><Tanggal nilai={t.tgl} onUbah={v => set({ tgl: v })} /></Kelompok>
      </div><button hidden /></form></Sheet>
}

function Dompet({ tutup, edit }) {
  const { act, s } = useApp(), [d, setD] = useState(edit || { nama: '', tipe: JENIS[0], no: '', saldo: 0, warna: WARNA[s.dompet.length % 6] }), set = x => setD(v => ({ ...v, ...x })), rp2 = rupa(d), bank = RUPA[merekDari(d)]
  return <Sheet judul={edit ? T`Ubah dompet` : T`Tambah dompet`} onClose={tutup} aksi={<Tombol disabled={!d.nama.trim() || d.saldo == null} onClick={() => { act({ type: 'simpan', di: 'dompet', item: { ...d, nama: d.nama.trim() } }, T`${d.nama} disimpan`); tutup() }}>{T`Simpan dompet`}</Tombol>}>
    <div className={rp2.className + ' muka contoh'} style={rp2.style}><Muka penuh d={{ ...d, nama: d.nama || T`Nama dompet`, saldo: d.saldo || 0 }} /></div>
    <Kelompok label={T`Jenis`}><Pilih label={T`Jenis dompet`} nilai={d.tipe} opsi={JENIS.map(k => [k, T(k)])} onPilih={tipe => set({ tipe })} /></Kelompok>
    <Isian label={T`Nama`}><input id="d-nama" value={d.nama} maxLength={24} onChange={e => set({ nama: e.target.value })} placeholder={T`Misalnya Mandiri`} /></Isian>
    {d.tipe !== 'Tunai' && <div className="chips">{Object.values(MEREK).slice(d.tipe === 'Bank' ? 0 : 9, d.tipe === 'Bank' ? 9 : 14).map(n => <Chip key={n} aktif={n === d.nama} onClick={() => set({ nama: n })}>{n}</Chip>)}</div>}
    {d.tipe !== 'Tunai' && <Isian label={T`Empat angka terakhir`} ket={T`Opsional, hanya untuk membedakan.`}><input id="d-no" inputMode="numeric" value={d.no} onChange={e => set({ no: e.target.value.replace(/\D/g, '').slice(0, 4) })} /></Isian>}
    {!edit && <Isian label={T`Saldo sekarang`}><Nominal nilai={d.saldo} onUbah={saldo => set({ saldo })} label={T`Saldo sekarang`} /></Isian>}
    <Kelompok label={T`Warna kartu`}><div className="warna">{bank && <button type="button" style={{ background: `linear-gradient(135deg,${bank[0]},${bank[1]})` }} aria-label={T`Ikut warna ${d.nama}`} aria-pressed={!d.polos} onClick={() => set({ polos: false })} />}{WARNA.map(w => <button type="button" key={w} className={'f-' + w} aria-label={T`Warna ` + w} aria-pressed={w === d.warna && (!bank || !!d.polos)} onClick={() => set({ warna: w, polos: true })} />)}</div>{bank && <small>{T`Pilihan pertama mengikuti warna ${d.nama}.`}</small>}</Kelompok></Sheet>
}
function Cocok({ tutup, id }) {
  const { s, catat } = useApp(), d = s.dompet.find(d => d.id === id), [n, setN] = useState(d.saldo), beda = bulat((n ?? d.saldo) - d.saldo)
  return <Sheet judul={T`Cocokkan saldo ${d.nama}`} onClose={tutup} aksi={<Tombol disabled={!beda} onClick={() => { catat({ tipe: 'koreksi', jml: beda, dompet: id, ket: T`Koreksi saldo`, tgl: iso() }); tutup() }}>{T`Sesuaikan saldo`}</Tombol>}><p>{T`Tulis saldo yang tertera di ${d.tipe === 'Tunai' ? T('dompetmu') : T('aplikasinya')}. Selisihnya dicatat sebagai koreksi, bukan pemasukan atau pengeluaran.`}</p><Isian label={T`Saldo sebenarnya`}><Nominal nilai={n} onUbah={setN} label={T`Saldo sebenarnya`} /></Isian><p className="dampak">{beda ? <>{T`Selisih ${<b>{beda > 0 ? '+' : ''}{rp(beda)}</b>}`}</> : T`Saldo sudah cocok.`}</p></Sheet>
}
function Riwayat({ tutup, id }) {
  const { s } = useApp(), { U } = useUang(), d = s.dompet.find(d => d.id === id), r = riwayat(s, id)
  return <Sheet judul={T`Riwayat ${d.nama}`} onClose={tutup} lebar={600}><p className="angka">{U(d.saldo)}</p>{r.length ? <ul className="cek">{r.map(t => <li key={t.id}><span><b>{t.ket}</b><small>{T`${tgl(t.tgl)} · saldo ${U(t.sesudah)}`}</small></span><b className={t.ubah > 0 ? 'in' : 'out'}>{t.ubah > 0 ? '+' : ''}{U(t.ubah)}</b></li>)}</ul> : <Kosong judul={T`Belum ada pergerakan`}>{T`Transaksi dari dompet ini akan muncul di sini.`}</Kosong>}</Sheet>
}

function Pindah({ tutup, tipe, id, jml = 0 }) { // nabung, cair, isi, balik
  const { s, catat } = useApp(), am = tipe === 'isi' || tipe === 'balik', x = s[am ? 'amplop' : 'goals'].find(x => x.id === id)
  const [n, setN] = useState(jml), [d, setD] = useState(s.aktif), [salah, setSalah] = useState(''), { u, U } = useUang()
  const ada = am ? bulat(x.isi - x.pakai) : x.kumpul, masuk = tipe === 'nabung' || tipe === 'isi'
  const cepat = masuk ? (am ? [K(2), K(4), K(10), K(20)] : [K(4), K(10), K(20), K(40)]) : [pas(ada / 4), pas(ada / 2), ada].filter(Boolean)
  return <Sheet judul={{ nabung: T`Tambah dana ${x.nama}`, cair: T`Gunakan dana ${x.nama}`, isi: T`Isi amplop ${x.nama}`, balik: T`Kembalikan dari ${x.nama}` }[tipe]} onClose={tutup} aksi={<>{salah && <p className="salah" role="alert">{salah}</p>}<Tombol onClick={() => { const g = n == null ? T`Lengkapi hitungan nominalnya.` : catat({ tipe, jml: n, dompet: d, [am ? 'amplop' : 'goal']: id, ket: x.nama, tgl: iso() }); g ? setSalah(g) : tutup() }}>{masuk ? T`Pindahkan` : T`Kembalikan ke dompet`}</Tombol></>}>
    <p>{T`Sekarang ada ${<b>{U(ada)}</b>}.`}</p><Nominal nilai={n} autoFocus={matchMedia('(pointer:fine)').matches} onUbah={v => { setN(v); setSalah('') }} /><div className="chips">{cepat.map((c, i) => <Chip key={i} aktif={c === n} onClick={() => setN(c)}>{!masuk && c === ada ? T`Semua` : u(c)}</Chip>)}</div>
    <Kelompok label={masuk ? T`Dari dompet` : T`Ke dompet`}><PilihDompet nilai={d} onUbah={v => { setD(v); setSalah('') }} /></Kelompok></Sheet>
}

// Nilai yang tersimpan selalu bahasa Indonesia, terjemahannya hanya untuk tampilan.
const GRUP = ['Kebutuhan', 'Keinginan', 'Tabungan'], JENIS = ['Bank', 'E-Wallet', 'Tunai']
const FORM = {
  amplop: { judul: 'amplop', baru: { nama: '', ikon: 'makan', isi: 0, pakai: 0, kat: 1 }, ikon: 1, kat: 1 },
  goals: { judul: 'goal', baru: { nama: '', ikon: 'bintang', target: 0, kumpul: 0, tempo: geser(iso(), 180), rencana: 0 }, ikon: 1, uang: ['target', 'Target dana'], tempo: 'Ingin tercapai' },
  habit: { judul: 'kebiasaan', baru: { nama: '', ikon: 'celengan', hari: [] }, ikon: 1 },
  aset: { judul: 'aset', baru: { nama: '', nilai: 0 }, uang: ['nilai', 'Perkiraan nilai'] },
  utang: { judul: 'catatan utang', baru: { nama: '', jenis: 'utang', jml: 0, bayar: 0, tempo: geser(iso(), 30), penyedia: 'Lainnya', catatan: '' }, uang: ['jml', 'Jumlah'], tempo: 'Jatuh tempo' },
  kat: { judul: 'kategori', baru: { nama: '', ikon: 'lain', grup: 'Kebutuhan', alokasi: 0, dompet: null, sub: [] }, ikon: 1, uang: ['alokasi', 'Alokasi per bulan'] },
  rutin: { judul: 'transaksi rutin', baru: { nama: '', tipe: 'out', jml: 0, dompet: 1, kat: 3, hari: 1, aktif: true, akhir: '' }, uang: ['jml', 'Nominal'] },
}
function Form({ tutup, di, edit, isi }) {
  const { s, act } = useApp(), f = FORM[di], [x, setX] = useState(edit || { ...f.baru, ...(di === 'rutin' ? { dompet: s.aktif } : {}), ...isi }), set = v => setX(o => ({ ...o, ...v }))
  const nol = f.uang && di !== 'kat' && !(x[f.uang[0]] > 0), kurang = di === 'utang' && x.jml < x.bayar, putus = f.uang && x[f.uang[0]] == null
  const pesan = !x.nama.trim() ? T`Isi namanya dulu.` : putus || nol ? T`Isi nominalnya.` : kurang ? T`Jumlah lebih kecil dari yang sudah dibayar.` : ''
  return <Sheet judul={`${edit ? T`Ubah` : T`Tambah`} ${T(f.judul)}`} onClose={tutup} aksi={<><p className="dampak">{pesan}</p><Tombol disabled={!!pesan} onClick={() => { act({ type: 'simpan', di, item: { ...x, nama: x.nama.trim() } }, T`${x.nama.trim()} disimpan`); tutup() }}>{T`Simpan`}</Tombol></>}>
    {di === 'utang' && <Pilih label={T`Jenis`} nilai={x.jenis} opsi={[['utang', T`Utang`], ['piutang', T`Piutang`], ['bisnis', T`Bisnis`]]} onPilih={jenis => set({ jenis })} />}
    {di === 'rutin' && <Pilih label={T`Jenis`} nilai={x.tipe} opsi={[['out', T`Keluar`], ['in', T`Masuk`]]} onPilih={tipe => set({ tipe })} />}
    <Isian label={T`Nama`}><input id="f-nama" autoFocus={matchMedia('(pointer:fine)').matches} maxLength={40} value={x.nama} onChange={e => set({ nama: e.target.value })} /></Isian>
    {di === 'utang' && x.jenis === 'utang' && <Kelompok label={T`Penyedia`}><div className="chips">{PENYEDIA.map(p => <Chip key={p} aktif={p === x.penyedia} onClick={() => set({ penyedia: p, ...(x.nama ? {} : { nama: T(p) }) })}>{T(p)}</Chip>)}</div></Kelompok>}
    {f.uang && <Isian label={T(f.uang[1])}><Nominal label={T(f.uang[1])} nilai={x[f.uang[0]]} onUbah={v => set({ [f.uang[0]]: v })} /></Isian>}
    {f.tempo && <Kelompok label={T(f.tempo)}><Tanggal tempo nilai={x.tempo} onUbah={tempo => set({ tempo })} /></Kelompok>}
    {di === 'utang' && <Isian label={T`Keterangan`}><input id="f-cat" value={x.catatan} maxLength={120} placeholder={T`Opsional`} onChange={e => set({ catatan: e.target.value })} /></Isian>}
    {di === 'kat' && <Kelompok label={T`Kelompok`}><Pilih label={T`Kelompok`} nilai={x.grup} opsi={GRUP.map(k => [k, T(k)])} onPilih={grup => set({ grup })} /></Kelompok>}
    {di === 'kat' && <Kelompok label={T`Dompet sumber`}><div className="chips"><Chip aktif={!x.dompet} onClick={() => set({ dompet: null })}>{T`Semua dompet`}</Chip></div><PilihDompet nilai={x.dompet} onUbah={dompet => set({ dompet })} /></Kelompok>}
    {f.kat && <Kelompok label={T`Dicatat ke kategori`}><div className="chips">{s.kat.map(k => <Chip key={k.id} aktif={k.id === x.kat} onClick={() => set({ kat: k.id })}>{k.nama}</Chip>)}</div></Kelompok>}
    {di === 'rutin' && <><Isian label={T`Setiap tanggal`}><select id="f-hari" value={x.hari} onChange={e => set({ hari: +e.target.value })}>{Array.from({ length: 28 }, (_, i) => <option key={i}>{i + 1}</option>)}</select></Isian><Kelompok label={T`Dompet`}><PilihDompet nilai={x.dompet} onUbah={dompet => set({ dompet })} /></Kelompok>{x.tipe === 'out' && <Kelompok label={T`Kategori`}><div className="chips">{s.kat.map(k => <Chip key={k.id} aktif={k.id === x.kat} onClick={() => set({ kat: k.id })}>{k.nama}</Chip>)}</div></Kelompok>}</>}
    {f.ikon && <Kelompok label={T`Ikon`}><PilihIkon nilai={x.ikon} onUbah={ikon => set({ ikon })} /></Kelompok>}</Sheet>
}
function Sub({ tutup, id }) {
  const { s, act } = useApp(), k = s.kat.find(k => k.id === id), [a, setA] = useState(k.sub), total = jumlah(a, x => x.alokasi || 0)
  const ganti = (i, v) => setA(a.map((x, j) => j === i ? { ...x, ...v } : x)), sah = a.every(x => x.nama.trim() && x.alokasi != null)
  return <Sheet judul={T`Rincian ${k.nama}`} onClose={tutup} aksi={<Tombol disabled={!sah} onClick={() => { act({ type: 'simpan', di: 'kat', item: { ...k, sub: a, alokasi: Math.max(k.alokasi, total) } }, T`Rincian disimpan`); tutup() }}>{T`Simpan rincian`}</Tombol>}>
    <p>{T`Pecah alokasi supaya tahu jatah tiap pos.`}</p>{a.map((x, i) => <div className="subrow" key={i}><input id={'sub' + i} aria-label={T`Nama subkategori`} value={x.nama} placeholder={T`Nama`} maxLength={30} onChange={e => ganti(i, { nama: e.target.value })} /><Nominal label={T`Alokasi ` + x.nama} nilai={x.alokasi} onUbah={alokasi => ganti(i, { alokasi })} /><button type="button" className="bulat" aria-label={T`Hapus ` + x.nama} onClick={() => setA(a.filter((_, j) => j !== i))}><Trash2 size={18} /></button></div>)}
    <Tombol jenis="garis" onClick={() => setA([...a, { nama: '', alokasi: 0 }])}>{T`Tambah subkategori`}</Tombol><p className="dampak">{T`Total rincian ${<b>{rp(total)}</b>} dari alokasi ${<b>{rp(k.alokasi)}</b>}${total > k.alokasi && T`. Alokasi akan dinaikkan mengikuti rincian`}`}</p></Sheet>
}
function Daftar({ tutup, judul, saring }) {
  const { s } = useApp(), { U } = useUang(), a = urut(s.tx.filter(saring)), out = jumlah(a.filter(t => t.tipe === 'out')), masuk = jumlah(a.filter(t => t.tipe === 'in'))
  return <Sheet judul={judul} lebar={600} onClose={tutup}>{a.length ? <><p className="dampak">{out > 0 && <>{T`Keluar ${<b>{U(out)}</b>} `}</>}{masuk > 0 && <>{T`Masuk ${<b>{U(masuk)}</b>}`}</>}</p>{a.map(t => <Baris key={t.id} t={t} tanggal />)}</> : <Kosong judul={T`Tidak ada transaksi`}>{T`Belum ada catatan untuk bagian ini.`}</Kosong>}</Sheet>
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
function Masuk({ tutup }) {
  const { s, act, go } = useApp(), [e, setE] = useState(s.set.email || ''), sah = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim())
  const masuk = v => { v.preventDefault(); if (!sah) return; const email = rapiEmail(e), admin = adminkah({ set: { email } }); act({ type: 'set', set: { email } }, admin ? T`Masuk sebagai admin` : T`Masuk sebagai ${email}`); admin ? go('admin') : tutup() }
  return <Sheet judul={T`Pilih akun`} onClose={tutup} aksi={<>{s.set.email && <Tombol jenis="garis" onClick={() => { act({ type: 'set', set: { email: '' } }, T`Kamu sudah keluar`); go('home') }}>{T`Keluar`}</Tombol>}<Tombol disabled={!sah} onClick={masuk}>{T`Masuk`}</Tombol></>}><form onSubmit={masuk}><Isian label={T`Email akun`} ket={T`Mode uji di perangkat ini, tanpa kata sandi. Login Google yang sebenarnya aktif setelah versi ini disambungkan ke server.`}><input id="akun" type="email" autoComplete="email" value={e} onChange={x => setE(x.target.value)} /></Isian></form></Sheet>
}
export const LEMBAR = { masuk: Masuk, susun: Susun, analisis: Analisis, tx: Tx, impor: Banyak, mutasi: Mutasi, cerita: Cerita, cek: Cek, mata: Mata, dompet: Dompet, cocok: Cocok, riwayat: Riwayat, pindah: Pindah, form: Form, sub: Sub, daftar: Daftar, cicilan: Cicilan, salin: Salin, tanya: Tanya }
