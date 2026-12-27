// Format uang, tanggal, dan pembaca kalimat. Nominal disimpan sebagai angka dalam satuan utama mata uangnya.
import { T, bhs } from './bahasa.js'
import { cycleForDate, cycleRange } from '../budgetCycle.js'

// Daftar dan tanda pemisahnya mengikuti moneyFormat.js di aplikasi asli. `unit` adalah langkah geser yang wajar (setara 25 ribu rupiah).
export const MATA = {
  IDR: { kode: 'IDR', simbol: 'Rp', nama: 'Rupiah Indonesia', digit: 0, desimal: ',', ribu: '.', unit: 25e3, kertas: [2e4, 5e4, 1e5, 5e5] },
  MYR: { kode: 'MYR', simbol: 'RM', nama: 'Ringgit Malaysia', digit: 2, desimal: '.', ribu: ',', unit: 10, kertas: [10, 20, 50, 100] },
  SGD: { kode: 'SGD', simbol: 'S$', nama: 'Dolar Singapura', digit: 2, desimal: '.', ribu: ',', unit: 5, kertas: [5, 10, 50, 100] },
  THB: { kode: 'THB', simbol: '\u0e3f', nama: 'Baht Thailand', digit: 2, desimal: '.', ribu: ',', unit: 100, kertas: [50, 100, 500, 1000] },
  TND: { kode: 'TND', simbol: 'DT', nama: 'Dinar Tunisia', digit: 3, desimal: ',', ribu: '\u00a0', unit: 5, kertas: [5, 10, 20, 50] },
}
let M = MATA.IDR
export const pakaiUang = k => { M = MATA[k] || MATA.IDR }
export const uangKini = () => M
// Pecahan sen dijumlah sebagai bilangan desimal, jadi setiap hasil dibulatkan ke seperseribu supaya 0,1 + 0,2 tetap 0,3.
export const bulat = n => Math.round(n * 1000) / 1000
export const pas = (n, m = M) => { const k = 10 ** m.digit; return Math.round(n * k + (n < 0 ? -1e-6 : 1e-6)) / k }
export const turun = n => { const k = 10 ** M.digit; return Math.floor(n * k + 1e-6) / k }
export const angka = (n, d = M.digit, m = M) => { const [a, b] = Math.abs(n).toFixed(d).split('.'); return a.replace(/\B(?=(\d{3})+$)/g, m.ribu) + (b ? m.desimal + b : '') }
const minus = n => n < 0 ? '−' : ''
export const rp = (n, m = M) => { const v = pas(n, m); return minus(v) + m.simbol + '\u00a0' + angka(v, m.digit, m) }
const pendek = (v, d) => { const t = v.toFixed(d); return (d ? t.replace(/\.?0+$/, '') : t).replace('.', M.desimal) }
export const singkat = n => {
  const a = Math.abs(n), S = bhs === 'en' ? ['K', 'M', 'B'] : ['\u00a0rb', '\u00a0jt', '\u00a0M'], x = t => minus(n) + M.simbol + '\u00a0' + t
  if (a >= 1e9) return x(pendek(a / 1e9, 1) + S[2])
  if (a >= 1e6) return x(pendek(a / 1e6, a < 1e7 ? 2 : 1) + S[1])
  if (M.digit) return a >= 1e5 ? x(pendek(a / 1e3, 1) + S[0]) : a >= 1e3 ? x(angka(a, 0)) : rp(n)
  return a >= 1e3 ? x(pendek(a / 1e3, 1) + S[0]) : x(pendek(a, 0))
}
export const persen = (n, d = 1) => { const t = n.toFixed(d).replace(/\.0+$/, ''); return (bhs === 'en' ? t : t.replace('.', ',')) + '%' }
export const desimal = (n, d = 1) => bhs === 'en' ? n.toFixed(d) : n.toFixed(d).replace('.', ',')

const dua = n => String(n).padStart(2, '0')
export const iso = (d = new Date()) => `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}`
export const dari = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
export const geser = (s, n) => { const d = dari(s); d.setDate(d.getDate() + n); return iso(d) }
export const selisih = (a, b) => Math.round((dari(b) - dari(a)) / 864e5)
const NAMA = {
  id: [['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'], ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']],
  en: [['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']],
}
export const bulan = i => NAMA[bhs][0][i], hariKe = i => NAMA[bhs][1][i]
export const tgl = (s, panjang) => {
  const d = dari(s), n = selisih(s, iso())
  if (!panjang && n === 0) return T('Hari ini')
  if (!panjang && n === 1) return T('Kemarin')
  const y = d.getFullYear() === new Date().getFullYear() ? '' : ' ' + d.getFullYear()
  return panjang ? `${hariKe(d.getDay())}, ${d.getDate()} ${bulan(d.getMonth())}${y}` : `${d.getDate()} ${bulan(d.getMonth()).slice(0, 3)}${y}`
}
// Untuk di tengah kalimat: "hari ini", tetapi "28 Des" tetap berhuruf besar.
export const tglKecil = s => selisih(s, iso()) >= 0 && selisih(s, iso()) < 2 ? tgl(s).toLowerCase() : tgl(s)
export const namaBulan = ym => { const [y, m] = ym.split('-').map(Number); return `${bulan(m - 1)} ${y}` }
export const geserBulan = (ym, n) => { const [y, m] = ym.split('-').map(Number); return iso(new Date(y, m - 1 + n, 1)).slice(0, 7) }

// Periode budget memakai aturan yang sama dengan data tersimpan: dinamai dari bulan mulainya.
// Mulai tanggal 25 berarti "2026-12" adalah 25 Desember sampai 24 Januari.
export const periode = (ym, mulai = 1) => { const { start, end } = cycleRange(ym, mulai); return [start, end] }
export const periodeKini = (mulai = 1, kini = iso()) => cycleForDate(kini, mulai)

// Kalkulator kecil: + − × ÷ dengan prioritas operator. Mengembalikan null bila tidak sah (termasuk bagi nol).
export const hitung = teks => {
  const s = String(teks).replaceAll(M.ribu, '').replace(/\s/g, '').replace(/,/g, '.').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-')
  const t = s.match(/\d+(?:\.\d*)?|[-+*/]/g)
  if (!t || t.join('') !== s) return null
  let i = 0
  const nilai = () => { const v = t[i++]; return v && /\d/.test(v) ? Number(v) : NaN }
  const kali = () => { let a = nilai(); while (t[i] === '*' || t[i] === '/') a = t[i++] === '*' ? a * nilai() : a / nilai(); return a }
  let h = kali()
  while (t[i] === '+' || t[i] === '-') h = t[i++] === '+' ? h + kali() : h - kali()
  return Number.isFinite(h) && i === t.length ? pas(h) : null
}
// Teks tempelan seperti "Rp 25.000,00" atau "1,234.50" menjadi tulisan yang dimengerti kolom nominal.
export const tempel = teks => {
  let t = String(teks).replace(/[^\d.,+\-*/×÷−]/g, '')
  if (/[+\-*/×÷−]/.test(t)) return t
  const m = t.match(/^(.*)[.,](\d+)$/), pecahan = m && (/[.,]/.test(m[1]) && !m[1].includes(t[m[1].length]) || m[2].length !== 3 || (M.digit === 3 && t[m[1].length] === M.desimal))
  return pecahan ? m[1].replace(/[.,]/g, '') + (M.digit ? M.desimal + m[2].slice(0, M.digit) : '') : t.replace(/[.,]/g, '')
}

const KATA = {
  1: 'kopi makan minum sarapan jajan bakso nasi warteg resto kafe cafe teh snack bekal gofood grabfood ayam mie roti martabak boba coffee tea lunch dinner breakfast food meal restaurant drink pizza burger',
  2: 'bensin ojek gojek grab parkir tol transport transportasi busway krl kereta taksi pertalite pertamax servis angkot bus train taxi fuel petrol gasoline parking toll uber',
  3: 'listrik internet wifi pulsa air pdam token tagihan kos kontrakan sewa cicilan indihome kuota bpjs electricity water rent bill bills phone insurance',
  4: 'obat dokter vitamin apotek klinik rs sakit medicine doctor pharmacy clinic hospital dentist',
  5: 'belanja baju sepatu skincare shopee tokopedia lazada pasar supermarket indomaret alfamart sabun dapur groceries shopping clothes shoes market',
  6: 'nonton bioskop film game netflix spotify konser musik liburan main movie cinema concert holiday music',
  7: 'buku kursus kuliah sekolah les spp kelas book books course school class tuition',
  8: 'saham reksadana emas investasi crypto obligasi stocks gold bonds etf',
}
const MASUK = /\b(gaji|gajian|bonus|terima|diterima|dapat|dapet|masuk|pemasukan|jual|jualan|honor|fee|proyek|thr|refund|cashback|salary|income|received|receive|got|sold|freelance|bonus)\b/
const bersih = s => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')

// Angka dalam kata, supaya hasil dikte ikut terbaca: "dua puluh lima ribu" -> 25000, "1 juta 500 ribu" -> 1500000.
const SATUAN = { nol: 0, satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9, sepuluh: 10, sebelas: 11, seratus: 100 }
export const angkaKata = teks => {
  const keluar = [], kata = teks.split(/(\s+)/); let a = []
  const siram = () => {
    if (!a.length) return
    let ekor = []; while (a.length && /^\s+$/.test(a.at(-1))) ekor.unshift(a.pop())
    const w = a.filter(x => x.trim()); let total = 0, kini = 0, skala = 0, huruf = 0
    for (const x of w) {
      if (/^\d+$/.test(x)) kini += +x
      else if (x in SATUAN) { kini += SATUAN[x]; huruf++ }
      else if (x === 'belas') { kini += 10; huruf++; skala++ }
      else if (x === 'puluh') { kini = kini - kini % 10 + (kini % 10) * 10; huruf++; skala++ }
      else if (x === 'ratus') { kini = kini - kini % 10 + (kini % 10) * 100; huruf++; skala++ }
      else if (x === 'setengah') { kini += .5; huruf++ }
      else { const k = /juta/.test(x) ? 1e6 : 1e3; total += (x[0] === 's' ? 1 : kini || 1) * k; kini = 0; skala++ }
    }
    // "dua kopi" bukan nominal, dan "25 ribu" sudah dibaca pola biasa.
    const pakai = w.some(x => /^(se)?(ribu|juta)$|^ratus$|^seratus$|^puluh$|^sepuluh$|^belas$|^sebelas$/.test(x)) && (huruf > 0 || skala > 1 || /^se/.test(w[0]))
    keluar.push(pakai ? String(Math.round(total + kini)) : a.join(''), ...ekor); a = []
  }
  for (const k of kata) {
    const mulai = k in SATUAN || /^(seribu|sejuta|\d{1,3})$/.test(k), lanjut = /^(belas|puluh|ratus|ribu|juta|setengah)$/.test(k)
    if (mulai || (a.length && (lanjut || /^\s+$/.test(k)))) a.push(k); else { siram(); keluar.push(k) }
  }
  siram(); return keluar.join('')
}
// "kopi 25rb, terus bensin 50rb" -> satu kalimat per transaksi. Potongan tanpa angka ikut kalimat di sebelahnya.
export const pecah = teks => {
  const ada = t => /\d/.test(angkaKata(t.toLowerCase())), hasil = []
  for (const kuat of String(teks).split(/\n|;|[.!?](?=\s|$)|,?\s+(?:terus|lalu|kemudian|habis itu|abis itu|and then|then)\s+/i)) {
    let tunggu = '', awal = hasil.length
    for (const p of kuat.split(/(,\s+|\s+(?:dan|and|sama)\s+)/i)) {
      if (/^(,\s+|\s+(dan|and|sama)\s+)$/i.test(p)) { tunggu = tunggu ? tunggu + p : ''; continue }
      if (ada(p)) { hasil.push((tunggu + p).trim()); tunggu = '' } else if (hasil.length > awal) hasil[hasil.length - 1] += ' ' + p.trim(); else tunggu += p
    }
    if (tunggu.trim() && hasil.length === awal) hasil.push(tunggu.trim())
  }
  return hasil.filter(x => /[\p{L}\d]/u.test(x))
}
export const adaHari = t => /\b(kemarin|yesterday|hari (?:yang )?lalu|days? ago|tgl|tanggal)\b/i.test(t)

// "kopi 25rb gopay kemarin" -> rincian transaksi. Hanya mengusulkan; penyimpanan tetap menunggu pengguna.
export const baca = (teks, dompet = [], utama, hariAwal) => {
  let s = ' ' + angkaKata(bersih(teks).replace(/(?:\b(?:rp|rm|idr|myr|sgd|thb|tnd|dt|baht|ringgit)(?![a-z])\.?|s\$|฿)\s*(?=\d)/g, '')) + ' '
  const kini = iso(), inggris = bhs === 'en'
  let hari = hariAwal || kini
  const ambil = (re, fn) => { const m = s.match(re); if (m) { s = s.replace(m[0], ' '); return fn(m) } }
  ambil(/\b(kemarin|yesterday)\b/, () => { hari = geser(kini, -1) })
  ambil(/\b(\d{1,2}) (?:hari (?:yang )?lalu|days? ago)\b/, m => { hari = geser(kini, -m[1]) })
  ambil(/\b(?:tgl|tanggal)\s*(\d{1,2})\b/, m => {
    const d = +m[1]; if (d < 1 || d > 31) return
    let ym = kini.slice(0, 7); if (`${ym}-${dua(d)}` > kini) ym = geserBulan(ym, -1)
    const c = `${ym}-${dua(d)}`; if (iso(dari(c)) === c) hari = c
  })
  ambil(/\b(hari ini|tadi pagi|tadi siang|tadi malam|tadi|today|this morning|tonight)\b/, () => {})
  let jml = ambil(/(?<![\w.,])(\d+(?:[.,]\d+)*)\s*(rb|ribu|k|jt|juta|mil|million|m)\b/, m => {
    if (m[2] === 'm' && !inggris) return undefined
    const besar = /^(jt|juta|mil|million|m)$/.test(m[2]) ? 1e6 : 1e3
    // "1.500rb" adalah pemisah ribuan, "1.5jt" adalah desimal.
    const n = /^\d{1,3}([.,]\d{3})+$/.test(m[1]) ? Number(m[1].replace(/[.,]/g, '')) : Number(m[1].replace(',', '.'))
    return pas(n * besar)
  })
  if (jml === undefined) {
    if (!M.digit) jml = ambil(/(?<![\w.,])(\d{1,3}(?:[.,]\d{3})+|\d{3,})(?![\w])/, m => Number(m[1].replace(/[.,]/g, '')))
    else { // Mata uang bersen: nominalnya angka yang berpecahan, atau angka terakhir ("2 kopi 12").
      const a = [...s.matchAll(/(?<![\w.,])\d+(?:[.,]\d+)*(?![\w])/g)], m = a.filter(x => /[.,]\d{1,3}$/.test(x[0])).at(-1) || a.at(-1)
      if (m) { s = s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length); jml = hitung(tempel(m[0])) }
    }
  }
  if (!Number.isFinite(jml)) jml = 0
  const kena = dompet.map(d => ({ d, i: s.indexOf(' ' + bersih(d.nama) + ' ') })).concat(
    /\b(cash|tunai)\b/.test(s) ? dompet.filter(d => d.tipe === 'Tunai').map(d => ({ d, i: s.search(/\b(cash|tunai)\b/) })) : [])
    .filter(x => x.i >= 0).sort((a, b) => a.i - b.i).map(x => x.d).filter((d, i, a) => a.indexOf(d) === i)
  const pindah = /\b(transfer|tf|pindah|topup|top up|move|send)\b/.test(s) && kena.length > 1
  const masuk = !pindah && MASUK.test(s)
  let kat = masuk ? null : 9
  if (!masuk && !pindah) for (const [id, k] of Object.entries(KATA)) if (k.split(' ').some(w => s.includes(' ' + w + ' '))) { kat = +id; break }
  let ket = s
  for (const d of kena) ket = ket.replace(' ' + bersih(d.nama) + ' ', ' ')
  if (inggris) ket = ket.replace(/\b(from|to|with|using|on|for|at|bought|buy|paid|pay|spent|a|the|by|via|i|my)\b/g, ' ')
  ket = ket.replace(/\b(dari|pakai|pake|via|ke|dengan|cash|catat|beli|pengeluaran|bayar pakai|seharga|sebesar)\b/g, ' ').replace(/[^\p{L}\p{N}&/' -]/gu, ' ').replace(/\s+/g, ' ').trim()
  ket = ket ? ket[0].toUpperCase() + ket.slice(1) : T(pindah ? 'Transfer' : masuk ? 'Pemasukan' : 'Pengeluaran')
  // "dari A ke B" dan "ke B dari A" sama-sama terbaca benar.
  let [asal, ke] = kena
  if (pindah) { const m = s.match(/\b(?:ke|to)\s+(\S+(?:\s\S+)?)/); if (m && m[1].startsWith(bersih(asal.nama))) [asal, ke] = [ke, asal] }
  return { tipe: pindah ? 'tf' : masuk ? 'in' : 'out', jml, ket: pindah ? T('Transfer') : ket, tgl: hari, dompet: (asal || dompet.find(d => d.id === utama) || dompet[0])?.id, ...(pindah ? { ke: ke.id } : { kat }) }
}

// Nominal di kalimat contoh: "25rb" untuk rupiah, angka biasa untuk mata uang lain.
export const misal = ribu => M.digit ? String(Math.max(1, Math.round(ribu / 5))) : ribu + (bhs === 'en' ? 'k' : 'rb')
