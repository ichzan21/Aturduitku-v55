// Layar pemuatan. Dipakai dua kali dengan isi yang sama: langsung di index.html (lewat vite.config.js) sebelum aplikasi terunduh,
// lalu oleh AppBoot.jsx selama login dan data diperiksa. Karena sama, pergantiannya tidak terlihat.
import { oyenLari } from './baru/oyen-lari.js'

export const KATA = {
  id: { app: 'Menyiapkan halamanmu', auth: 'Memeriksa akunmu', data: 'Mengambil catatanmu', luring: 'Internetmu terputus', lama: 'Lebih lama dari biasanya. Periksa internetmu, lalu coba lagi.', sambung: 'Sambungkan internet, lalu coba lagi.', aman: 'Catatanmu tetap aman, dan kamu tidak keluar dari akun.', ulang: 'Muat ulang' },
  en: { app: 'Getting your page ready', auth: 'Checking your account', data: 'Fetching your records', luring: 'You are offline', lama: 'This is taking longer than usual. Check your connection, then try again.', sambung: 'Connect to the internet, then try again.', aman: 'Your records are safe, and you stay signed in.', ulang: 'Reload' },
}
// Oyen berlari di atas jahitan dompet dan menangkap koin.
export const adegan = `<i class="koinM"></i><i class="koinM"></i><i class="koinM"></i><span class="pelari lari">${oyenLari}</span><i class="jahitan"></i>`
const dua = k => ['id', 'en'].map(b => `<span lang="${b}">${KATA[b][k]}</span>`).join('')
export const splash = `<main class="app-boot boot-splash"><div class="adeganM" aria-hidden="true">${adegan}</div><h1>AturDuitku</h1><p role="status">${dua('app')}</p><div class="app-boot-help"><p>${dua('lama')}</p><p>${dua('aman')}</p><button type="button" onclick="location.reload()">${dua('ulang')}</button></div></main>`
// Semua gerak dihitung dari waktu halaman dibuka, jadi langkah Oyen bersambung saat layar pertama diganti layar kedua.
export const samakan = el => { try { for (const a of el.getAnimations({ subtree: true })) a.startTime = 0 } catch { /* browser lama: geraknya mulai dari awal */ } }
