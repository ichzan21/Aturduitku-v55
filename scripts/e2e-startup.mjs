// Layar pemuatan: sebelum aplikasi terunduh (index.html), selama aplikasi dan data diambil (AppBoot), sampai aplikasi terbuka.
// GAMBAR=<folder> menyimpan foto tiap keadaan.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { mulai } from './helpers/server-tiruan.mjs'

const m = await mulai(), G = process.env.GAMBAR; if (G) mkdirSync(G, { recursive: true })
const foto = (p, n) => G && p.screenshot({ path: `${G}/${n}.png` })
const letak = l => l.evaluate(n => { const k = n.getBoundingClientRect(); return [k.x, k.y, k.width, k.height].map(Math.round) })
const gerbang = () => { let buka; const tunggu = new Promise(r => { buka = r }); return { tunggu, buka } }
const uji = async ({ lebar, tinggi, bahasa, hp }) => {
  const nama = `${lebar}x${tinggi} ${bahasa}`, en = bahasa === 'en', t = await m.buka({ lebar, tinggi, bahasa, hp, masuk: false }), p = t.p
  const utama = gerbang(), app = gerbang()
  await t.ctx.route('**/assets/index-*.js', async r => { await utama.tunggu; await r.continue() })
  await t.ctx.route('**/assets/App-*.js', async r => { await app.tunggu; await r.continue() })
  await p.goto(m.alamat, { waitUntil: 'commit' })
  const judul = p.locator('.app-boot h1'), kata = p.locator('.app-boot [role=status]'), ulang = p.getByRole('button', { name: en ? 'Reload' : 'Muat ulang' })
  await judul.waitFor(); await p.waitForFunction(() => document.fonts.check('700 28px Jakarta') && document.fonts.check('500 17px Jakarta')); await p.waitForTimeout(400)
  assert.match(await p.evaluate(() => document.querySelector('.app-boot').className), /boot-splash/)
  assert.equal((await kata.innerText()).trim(), en ? 'Getting your page ready' : 'Menyiapkan halamanmu')
  assert.equal(await p.evaluate(() => document.fonts.check('700 28px Jakarta')), true, 'huruf Jakarta sudah dipakai sejak layar pertama')
  assert.equal(await p.locator('.adeganM image').evaluate(async n => { const g = new Image(); g.src = n.getAttribute('href'); await g.decode(); return g.naturalWidth > 0 }), true)
  assert.ok(await p.evaluate(() => document.querySelector('.adeganM').getAnimations({ subtree: true }).length) >= 8, 'Oyen dan koin bergerak')
  assert.deepEqual([await p.locator('.adeganM .pelari').count(), await p.locator('.adeganM .dompetM').count()], [0, 1], 'Oyen mengisi dompet, tidak berlari')
  assert.equal(await p.evaluate(() => new Set(document.querySelector('.adeganM').getAnimations({ subtree: true }).map(a => a.effect.getTiming().duration)).size), 1, 'semua gerak satu putaran, jadi ulangannya tidak putus')
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
  const awal = [await letak(judul), await letak(kata), await letak(p.locator('.adeganM'))]
  await foto(p, `1-awal ${nama}`)
  utama.buka(); await p.getByTestId('app-boot').waitFor(); await p.waitForTimeout(120)
  assert.deepEqual([await letak(judul), await letak(kata), await letak(p.locator('.adeganM'))], awal, 'pergantian layar tidak menggeser apa pun')
  assert.equal(await p.evaluate(() => document.querySelector('.adeganM').getAnimations({ subtree: true }).every(a => a.startTime === 0)), true, 'gerak Oyen bersambung')
  await p.clock.fastForward(9000); await ulang.waitFor()
  assert.ok((await ulang.boundingBox()).height >= 44)
  assert.equal(await p.getByText(en ? 'Your records are safe, and you stay signed in.' : 'Catatanmu tetap aman, dan kamu tidak keluar dari akun.').isVisible(), true)
  const b = await ulang.boundingBox(); assert.ok(b.y + b.height <= tinggi, 'tombol tidak terpotong')
  await foto(p, `2-lama ${nama}`)
  await t.ctx.setOffline(true); await p.getByText(en ? 'You are offline' : 'Internetmu terputus').waitFor(); await foto(p, `3-luring ${nama}`); await t.ctx.setOffline(false)
  await p.emulateMedia({ reducedMotion: 'reduce' }); assert.equal(await p.evaluate(() => document.querySelector('.adeganM').getAnimations({ subtree: true }).length), 0); await foto(p, `4-tenang ${nama}`); await p.emulateMedia({ reducedMotion: 'no-preference' })
  app.buka(); await p.waitForFunction(() => !document.querySelector('.app-boot'), null, { timeout: 30000 })
  assert.deepEqual(t.galat, []); assert.equal(t.akun.simpan, 0); await t.ctx.close(); console.log('lolos layar pemuatan ' + nama)
}
const lambat = async () => {
  const t = await m.buka({ masuk: false, lebar: 390, tinggi: 844, hp: true }), utama = gerbang()
  await t.ctx.route('**/assets/index-*.js', async r => { await utama.tunggu; await r.continue() })
  await t.p.goto(m.alamat, { waitUntil: 'commit' }); await t.p.locator('.app-boot h1').waitFor(); await t.p.clock.fastForward(9000)
  await t.p.getByRole('button', { name: 'Muat ulang' }).waitFor(); await foto(t.p, '5-utama-lambat'); utama.buka(); await t.ctx.close(); console.log('lolos berkas utama lambat')
}
const rusak = async () => {
  const t = await m.buka({ masuk: false, lebar: 390, tinggi: 844, hp: true })
  await t.ctx.route('**/assets/index-*.js', r => r.fulfill({ contentType: 'text/javascript', body: 'throw new Error("<b>uji</b>")' }))
  await t.p.goto(m.alamat); await t.p.getByText('AturDuitku belum dapat dibuka').waitFor(); assert.equal(await t.p.locator('details b').count(), 0); await foto(t.p, '6-rusak'); await t.ctx.close(); console.log('lolos aplikasi rusak')
}
const cobaLagi = async () => {
  const t = await m.buka({ masuk: false }); let n = 0
  await t.ctx.route('**/assets/App-*.js', r => ++n === 1 ? r.abort('failed') : r.continue())
  await t.p.goto(m.alamat); await t.p.waitForFunction(() => document.querySelector('#root > *') && !document.querySelector('.app-boot'), null, { timeout: 30000 }); assert.equal(n, 2); await t.ctx.close(); console.log('lolos berkas gagal dicoba lagi sekali')
}
const hasil = await Promise.allSettled([uji({ lebar: 390, tinggi: 844, bahasa: 'id', hp: true }), uji({ lebar: 1440, tinggi: 900, bahasa: 'en' }), uji({ lebar: 320, tinggi: 480, bahasa: 'id', hp: true }), lambat(), rusak(), cobaLagi()])
await m.selesai()
const gagal = hasil.filter(h => h.status === 'rejected'); gagal.forEach(h => console.log('GAGAL', String(h.reason.stack || h.reason).slice(0, 900)))
console.log(`${hasil.length - gagal.length}/${hasil.length} lolos`); process.exit(gagal.length ? 1 : 0)
