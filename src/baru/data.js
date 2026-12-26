import { iso, geser } from './uang.js'

export const VERSI = 1
export const STAGE = { home: 'lilac', dompet: 'lilac', transaksi: 'sky', budget: 'pink', amplop: 'mango', goals: 'mint', habit: 'oren', aset: 'lilac', utang: 'coral', laporan: 'sky', setting: 'abu', admin: 'abu' }
export const WARNA = ['lilac', 'mint', 'mango', 'sky', 'coral', 'pink']
export const PENYEDIA = ['Shopee PayLater', 'SPayLater', 'Kredivo', 'Akulaku', 'GoPayLater', 'Traveloka PayLater', 'LazPayLater', 'Home Credit', 'Kartu Kredit', 'Pinjaman Teman', 'Lainnya']

export const contoh = () => {
  const h = iso(), t = n => geser(h, n)
  const baris = [[0, 'Kopi susu', 28e3, 1, 2], [0, 'Proyek desain', 15e5, 0, 1], [0, 'Transportasi kantor', 42e3, 2, 2], [0, 'Belanja dapur', 185e3, 5, 1], [-1, 'Makan siang', 65e3, 1, 3], [-1, 'Bioskop', 95e3, 6, 2], [-2, 'Internet', 325e3, 3, 1], [-3, 'Belanja rumah', 4e5, 5, 1], [-4, 'Gaji bulanan', 8e6, 0, 1], [-5, 'Bensin', 175e3, 2, 1], [-7, 'Makan bersama', 195e3, 1, 1], [-10, 'Buku', 135e3, 7, 3], [-11, 'Belanja rutin', 3e5, 5, 1], [-14, 'Proyek ilustrasi', 25e5, 0, 1], [-20, 'Bekal', 58e3, 1, 2], [-24, 'Beli vitamin', 85e3, 4, 1], [-31, 'Gaji bulanan', 8e6, 0, 1], [-32, 'Belanja bulanan', 11e5, 5, 1], [-39, 'Makan keluarga', 64e4, 1, 1], [-62, 'Tiket perjalanan', 85e4, 2, 1], [-64, 'Gaji bulanan', 8e6, 0, 1]]
  const kat = [['Makan & Minum', 'makan', 'Kebutuhan', 16e5, 1], ['Transportasi', 'mobil', 'Kebutuhan', 85e4], ['Tagihan & Utilitas', 'tagihan', 'Kebutuhan', 11e5], ['Kesehatan', 'sehat', 'Kebutuhan', 45e4], ['Belanja', 'belanja', 'Keinginan', 12e5], ['Hiburan', 'hiburan', 'Keinginan', 5e5], ['Pendidikan', 'buku', 'Keinginan', 3e5], ['Investasi', 'investasi', 'Tabungan', 1e6], ['Lainnya', 'lain', 'Kebutuhan', 2e5]]
  return {
    v: VERSI, next: 1000, nama: 'Iksan', aktif: 1,
    dompet: [
      { id: 1, nama: 'BCA', tipe: 'Bank', no: '4821', saldo: 845e4, warna: 'lilac' },
      { id: 2, nama: 'GoPay', tipe: 'E-Wallet', no: '5620', saldo: 825e3, warna: 'mint' },
      { id: 3, nama: 'Tunai', tipe: 'Tunai', no: '', saldo: 375e3, warna: 'mango' }],
    tx: baris.map(([n, ket, jml, k, dompet], i) => ({ id: 900 - i, tgl: t(n), ket, jml, tipe: k ? 'out' : 'in', dompet, kat: k || null })),
    kat: kat.map(([nama, ikon, grup, alokasi, dompet], i) => ({ id: i + 1, nama, ikon, grup, alokasi, dompet: dompet || null, sub: i === 2 ? [{ nama: 'Listrik', alokasi: 5e5 }, { nama: 'Internet', alokasi: 35e4 }] : [] })),
    amplop: [['Makan siang', 'makan', 75e4, 1], ['Transportasi', 'mobil', 6e5, 2], ['Belanja rumah', 'belanja', 95e4, 5]].map(([nama, ikon, isi, k], i) => ({ id: i + 1, nama, ikon, isi, pakai: 0, kat: k })),
    goals: [['Liburan ke Jepang', 'pesawat', 18e6, 12e6, 184], ['Dana darurat', 'perisai', 30e6, 24e6, 215], ['Laptop baru', 'laptop', 145e5, 42e5, 246]].map(([nama, ikon, target, kumpul, n], i) => ({ id: i + 1, nama, ikon, target, kumpul, tempo: t(n), rencana: [1e6, 85e4, 125e4][i] })),
    habit: [['Catat transaksi', 'tagihan'], ['Cek saldo dompet', 'dompet'], ['Bawa bekal', 'makan'], ['Sisihkan uang', 'celengan']].map(([nama, ikon], i) => ({ id: i + 1, nama, ikon, hari: Array.from({ length: 21 }, (_, j) => j).filter(n => i === 0 || ((n + i) % (i + 1) > 0 && !(n === 0 && i > 1))).map(n => t(-n)) })),
    utang: [['Cicilan motor', 'utang', 165e4, 7, 'Lainnya'], ['Kartu kredit', 'utang', 97e4, 9, 'Kartu Kredit'], ['Pinjaman Rani', 'piutang', 85e4, 11, 'Pinjaman Teman']].map(([nama, jenis, jml, n, penyedia], i) => ({ id: i + 1, nama, jenis, jml, bayar: 0, tempo: t(n), penyedia, catatan: '' })),
    aset: [['Emas batangan', 128e5, 112e5, 119e5], ['Laptop kerja', 82e5, 94e5, 88e5], ['Sepeda motor', 165e5, 172e5, 169e5]].map(([nama, nilai, a, b], i) => ({ id: i + 1, nama, nilai, riwayat: [[-150, a], [-70, b], [-12, nilai]].map(([n, nilai]) => ({ tgl: t(n), nilai })) })),
    rutin: [{ id: 1, nama: 'Langganan musik', tipe: 'out', jml: 55e3, dompet: 1, kat: 6, hari: 25, aktif: false, akhir: '' }],
    tutup: [],
    set: { tema: 'auto', sembunyi: false, mulai: 1, darurat: 30e6, bahasa: 'id', uang: 'IDR' },
    user: ['Ayu', 'Wahyu', 'Galih', 'Farah'].map((nama, i) => ({ id: i + 1, nama, email: nama.toLowerCase() + '@example.invalid', order: 'DEMO-00' + (i + 1), status: i ? 'aktif' : 'menunggu', daftar: t(-[0, 9, 21, 40][i]), masuk: t(-[0, 1, 3, 12][i]), cara: i % 2 ? 'Email' : 'Google' })),
    tepis: [],
  }
}

// Bagian Home yang urutannya bisa diatur pengguna.
export const BAGIAN = { angka: 'Angka penting', tempat: 'Uangmu ada di mana', arus: 'Arus kas', terbaru: 'Terbaru', budget: 'Budget terpakai', tagihan: 'Tagihan terdekat', skor: 'Skor keuangan' }
export const urutHome = s => { const a = Object.keys(BAGIAN), p = (s.set.urut || []).filter(k => a.includes(k)); return [...p, ...a.filter(k => !p.includes(k))] }

export const MODE = { belanja: ['home', 'transaksi', 'budget', 'laporan', 'setting'], kas: ['home', 'dompet', 'transaksi', 'budget', 'goals', 'utang', 'laporan', 'setting'] }
// Menu yang dipakai pengguna. Home dan Setting selalu ada. Kosong berarti semuanya tampil.
export const menuDipakai = s => s.set.menu || (s.set.simpel ? MODE.belanja : null)
// Admin hanya untuk email ini. Di versi yang tersambung server, izinnya harus tetap diperiksa server.
const ADMIN = ['ichzan24@gmail.com']
export const rapiEmail = e => String(e || '').trim().toLowerCase()
export const adminkah = s => ADMIN.includes(rapiEmail(s.set.email))
export const tampak = (s, k) => k === 'admin' ? adminkah(s) : k === 'home' || k === 'setting' || !menuDipakai(s) || menuDipakai(s).includes(k)

// Nama bawaan dalam dua bahasa. Hanya nama kategori dan isi contoh (id di bawah 1000) yang masih sama persis yang ikut berganti bahasa.
const NAMA = Object.entries({ 'Kopi susu': 'Latte', 'Proyek desain': 'Design project', 'Transportasi kantor': 'Commute', 'Belanja dapur': 'Groceries', 'Makan siang': 'Lunch', Bioskop: 'Cinema', 'Belanja rumah': 'Household shopping', 'Gaji bulanan': 'Monthly salary', Bensin: 'Fuel', 'Makan bersama': 'Dinner with friends', Buku: 'Books', 'Belanja rutin': 'Weekly shopping', 'Proyek ilustrasi': 'Illustration project', Bekal: 'Packed lunch', 'Beli vitamin': 'Vitamins', 'Belanja bulanan': 'Monthly shopping', 'Makan keluarga': 'Family dinner', 'Tiket perjalanan': 'Travel tickets',
  'Makan & Minum': 'Food & Drink', Transportasi: 'Transport', 'Tagihan & Utilitas': 'Bills & Utilities', Kesehatan: 'Health', Belanja: 'Shopping', Hiburan: 'Entertainment', Pendidikan: 'Education', Investasi: 'Investing', Lainnya: 'Other', Listrik: 'Electricity', Tunai: 'Cash',
  'Liburan ke Jepang': 'Trip to Japan', 'Dana darurat': 'Emergency fund', 'Laptop baru': 'New laptop', 'Catat transaksi': 'Log transactions', 'Cek saldo dompet': 'Check wallet balance', 'Bawa bekal': 'Bring lunch', 'Sisihkan uang': 'Set money aside', 'Cicilan motor': 'Motorbike loan', 'Kartu kredit': 'Credit card', 'Pinjaman Rani': 'Loan to Rani', 'Emas batangan': 'Gold bars', 'Laptop kerja': 'Work laptop', 'Sepeda motor': 'Motorbike', 'Langganan musik': 'Music subscription' })
export const gantiBahasa = (s, b) => {
  const K = new Map(b === 'en' ? NAMA : NAMA.map(([a, z]) => [z, a])), n = v => K.get(v) || v, x = { ...s, set: { ...s.set, bahasa: b } }
  x.tx = s.tx.map(t => t.id < 1000 ? { ...t, ket: n(t.ket) } : t)
  for (const di of ['dompet', 'kat', 'amplop', 'goals', 'habit', 'utang', 'aset', 'rutin']) x[di] = s[di].map(y => y.id < 1000 ? { ...y, nama: n(y.nama), ...(y.sub ? { sub: y.sub.map(z => ({ ...z, nama: n(z.nama) })) } : {}) } : y)
  return x
}
