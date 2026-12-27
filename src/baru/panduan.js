// Panduan untuk akun baru. Tiap langkah mencentang sendiri begitu isinya ada di catatan, dan boleh dilewati.
import { T } from './bahasa.js'
import { tampak } from './data.js'

export const langkahPanduan = s => {
  if (!s.panduan) return null
  const lewat = s.panduan.lewat || [], d = s.dompet[0]
  const langkah = [
    { k: 'saldo', judul: T`Isi saldo dompet`, ket: T`Tulis uang yang ada sekarang, supaya sisa uangmu benar sejak hari pertama.`, tombol: T`Isi saldo`, aksi: d ? { lembar: 'cocok', isi: { id: d.id } } : { lembar: 'dompet' }, beres: s.dompet.some(d => d.saldo) },
    { k: 'budget', judul: T`Tentukan jatah belanja`, ket: T`Dari sini Oyen menghitung berapa yang aman dibelanjakan tiap hari.`, tombol: T`Atur budget`, aksi: { hal: 'budget' }, beres: s.kat.some(k => k.alokasi > 0) },
    { k: 'catat', judul: T`Catat belanja pertama`, ket: T`Cukup nominal, dompet, dan kategorinya. Bisa juga diketik seperti pesan: kopi 25rb gopay.`, tombol: T`Catat belanja`, aksi: { lembar: 'tx', isi: { isi: { tipe: 'out' } } }, beres: s.tx.some(t => t.tipe === 'out') },
    { k: 'rutin', judul: T`Daftarkan tagihan rutin`, ket: T`Kos, internet, atau langganan. Tiap bulan tinggal ketuk Catat saat waktunya.`, tombol: T`Tambah rutin`, aksi: { lembar: 'form', isi: { di: 'rutin' } }, beres: s.rutin.length > 0 || s.kat.some(k => k.sub.some(x => x.tempo)) },
    { k: 'goal', judul: T`Buat satu tujuan menabung`, ket: T`Misalnya dana darurat atau liburan. Oyen menghitung perkiraan tercapainya.`, tombol: T`Buat goal`, aksi: { lembar: 'form', isi: { di: 'goals' } }, beres: s.goals.length > 0, hal: 'goals' },
  ].filter(x => !x.hal || !s.set || tampak(s, x.hal)).map(x => ({ ...x, lewat: !x.beres && lewat.includes(x.k) }))
  return { langkah, beres: langkah.filter(x => x.beres || x.lewat).length, kini: langkah.find(x => !x.beres && !x.lewat) }
}
