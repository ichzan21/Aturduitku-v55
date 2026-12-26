// Menjalankan aplikasi di browser dengan login dan server tiruan. Tidak ada satu pun permintaan yang keluar dari komputer ini.
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { build, preview } from 'vite'

const FIREBASE = `
const simpan = k => { try { return JSON.parse(localStorage.getItem('uji_' + k)) } catch { return null } }
const pendengar = new Set(); let kini = null
const orang = u => u && ({ ...u, providerData: [{ providerId: u.sandi ? 'password' : 'google.com' }], getIdToken: async () => 'token-uji-' + u.uid, reload: async () => {} })
export const auth = { get currentUser() { return kini } }
const pasang = u => { kini = orang(u); u ? localStorage.setItem('uji_user', JSON.stringify(u)) : localStorage.removeItem('uji_user'); pendengar.forEach(f => f(kini)); return { user: kini } }
kini = orang(simpan('user'))
const gagal = code => { throw Object.assign(new Error(code), { code }) }
export const signInWithGoogle = async () => pasang({ uid: 'u1', email: 'uji@example.invalid', displayName: 'Uji Google', emailVerified: true })
export const signInWithEmail = async (email, sandi) => sandi === 'benar-1234' ? pasang({ uid: 'u1', email, displayName: 'Uji', emailVerified: false, sandi: 1 }) : gagal('auth/invalid-credential')
export const signUpWithEmail = async (nama, email) => pasang({ uid: 'u1', email, displayName: nama, emailVerified: false, sandi: 1 })
export const signOutUser = async () => { pasang(null) }
export const sendResetPassword = async email => { (window.__surat ||= []).push('reset:' + email) }
export const sendVerificationEmail = async () => { (window.__surat ||= []).push('verifikasi') }
export const onAuthChange = cb => { pendengar.add(cb); setTimeout(() => cb(kini), 0); return () => pendengar.delete(cb) }
export const waitForAuthUser = async () => kini
export const getCurrentIdToken = async () => kini ? kini.getIdToken() : ''
`
// Memakai hasil build, jadi yang diuji sama dengan yang nanti tayang. UJI_DIST memakai ulang hasil build yang sudah ada.
export async function siapkan() {
  const outDir = mkdtempSync(join(tmpdir(), 'aturduitku-uji-'))
  await build({ configFile: './vite.config.js', logLevel: 'error', build: { outDir, emptyOutDir: true }, plugins: [{ name: 'login-tiruan', enforce: 'pre', load: id => id.replaceAll('\\', '/').endsWith('/src/firebase.js') ? FIREBASE : null }] })
  return outDir
}
export async function mulai() {
  const outDir = process.env.UJI_DIST || await siapkan()
  const vite = await preview({ configFile: './vite.config.js', logLevel: 'error', build: { outDir }, preview: { port: 5200 + Math.floor(Math.random() * 700), host: '127.0.0.1' } })
  const alamat = `http://127.0.0.1:${vite.httpServer.address().port}`, browser = await chromium.launch({ channel: 'chrome' })
  // `akun` adalah isi server untuk satu pengguna. Diubah langsung dari tes untuk meniru perangkat lain.
  const buka = async ({ data = null, onboarded = data !== null, status = 'approved', role = 'user', masuk = true, lebar = 1280, tinggi = 860, bahasa = 'id', hp = false, admin = null, ai = () => 'Halo dari server tiruan.', terverifikasi = true, tema = 'light', gagalMuat = false, kini = '2026-12-27T09:00:00+07:00', sebelum } = {}) => {
    const akun = { data, onboarded, status, role, version: data ? 3 : 0, updatedAt: data ? new Date().toISOString() : null, simpan: 0, gagalSimpan: false, gagalMuat, permintaan: [] }
    const ctx = await browser.newContext({ viewport: { width: lebar, height: tinggi }, hasTouch: hp, isMobile: hp, locale: 'id-ID', timezoneId: 'Asia/Jakarta', colorScheme: tema, serviceWorkers: 'block', acceptDownloads: true })
    await ctx.addInitScript(({ masuk, bahasa, terverifikasi }) => { if (location.protocol === 'about:' || sessionStorage.uji) return; sessionStorage.uji = 1; localStorage.setItem('aturduitku_lang', bahasa); if (masuk) localStorage.setItem('uji_user', JSON.stringify({ uid: 'u1', email: 'uji@example.invalid', displayName: 'Uji', emailVerified: terverifikasi, sandi: 1 })) }, { masuk, bahasa, terverifikasi })
    if (sebelum) await ctx.addInitScript(sebelum)
    await ctx.clock.install({ time: new Date(kini) })
    const p = await ctx.newPage(), galat = [], luar = []
    p.on('pageerror', e => galat.push(String(e.stack || e).slice(0, 700))); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) galat.push(m.text().slice(0, 700)) })
    const profil = () => ({ uid: 'u1', email: 'uji@example.invalid', displayName: 'Uji', approvalStatus: akun.status, role: akun.role }), awan = () => ({ ok: true, data: akun.data, version: akun.version, onboarded: akun.onboarded, updatedAt: akun.updatedAt, lastBackupAt: new Date().toISOString() })
    const jawab = async r => {
      const q = r.request(), u = new URL(q.url()), j = (body, status = 200) => r.fulfill({ status, json: body })
      if (u.origin !== alamat) { luar.push(q.url()); return r.abort() }
      if (!u.pathname.startsWith('/api/')) return r.continue()
      const isi = q.postDataJSON?.() || {}; akun.permintaan.push({ cara: q.method(), jalur: u.pathname + u.search, isi })
      if (u.pathname === '/api/users/me') return akun.gagalMuat ? j({ ok: false, error: 'Layanan belum tersedia' }, 503) : j({ ok: true, profile: profil(), cloud: akun.status === 'approved' ? awan() : null })
      if (u.pathname === '/api/users/data') {
        if (q.method() === 'GET') return akun.gagalMuat ? j({ ok: false, error: 'Layanan belum tersedia' }, 503) : j(awan())
        if (u.searchParams.get('backup')) return j({ ok: true, lastBackupAt: new Date().toISOString() })
        if (akun.gagalSimpan) return j({ ok: false, error: 'Server sibuk' }, 400)
        if (isi.baseVersion !== akun.version) return j({ ok: false, error: 'Data berubah di perangkat lain', code: 'DATA_CONFLICT', currentVersion: akun.version }, 409)
        Object.assign(akun, { data: isi.data, onboarded: !!isi.onboarded, version: akun.version + 1, updatedAt: new Date().toISOString(), simpan: akun.simpan + 1 })
        return j({ ok: true, version: akun.version, updatedAt: akun.updatedAt })
      }
      if (u.pathname === '/api/ai/cloudflare') { const b = await ai(isi); return b?.gagal ? j({ ok: false, error: b.gagal }, 503) : j({ ok: true, reply: b }) }
      if (u.pathname.startsWith('/api/admin/')) return admin ? admin(j, { cara: q.method(), jalur: u.pathname, cari: u.searchParams, isi }) : j({ ok: false, error: 'Khusus admin' }, 403)
      return j({ ok: true })
    }
    await ctx.route('**/*', jawab)
    const tersimpan = async (n = akun.simpan + 1, batas = 9000) => { const t = Date.now(); while (akun.simpan < n) { if (Date.now() - t > batas) throw Error('Tidak tersimpan ke server tiruan'); await p.waitForTimeout(60) } return akun.data }
    return { p, ctx, akun, galat, luar, tersimpan, ke: async h => { await p.goto('about:blank'); await p.goto(alamat + '/' + (h ? '#' + h : '')); await p.waitForFunction(() => document.querySelector('#root > *') && !document.querySelector('.app-boot,.boot-splash'), null, { timeout: 30000 }); await p.evaluate(() => document.fonts.ready) }, tutup: () => ctx.close() }
  }
  return { alamat, browser, buka, selesai: async () => { await browser.close(); vite.httpServer.closeAllConnections?.(); await vite.close() } }
}
