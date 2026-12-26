import test from 'node:test'
import assert from 'node:assert/strict'
import { bacaPerangkat, tulisPerangkat, pilahSetelan, rapikanPesan } from '../src/baru/perangkat.js'

const gudang = isi => { const m = new Map(Object.entries(isi || {})); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m } }

test('pilihan lama di perangkat tetap berlaku di tampilan baru', () => {
  const p = bacaPerangkat(gudang({ aturduitku_dark: '1', aturduitku_blur: '1', aturduitku_simple_mode: '1' }))
  assert.deepEqual([p.tema, p.sembunyi, p.simpel], ['gelap', true, true])
  assert.equal(bacaPerangkat(gudang({ aturduitku_dark: '0' })).tema, 'terang')
})
test('perangkat baru mengikuti tema sistem', () => assert.equal(bacaPerangkat(gudang()).tema, 'auto'))
test('pilihan yang diubah terbaca lagi setelah dibuka ulang', () => {
  const g = gudang({ aturduitku_dark: '1' })
  tulisPerangkat(g, { tema: 'auto', sembunyi: true, simpel: false, aktif: 7 })
  assert.deepEqual(bacaPerangkat(g), { tema: 'auto', sembunyi: true, simpel: false, aktif: 7 })
  tulisPerangkat(g, { tema: 'terang' }); assert.equal(bacaPerangkat(g).tema, 'terang')
})
test('penyimpanan yang diblokir browser tidak membuat aplikasi gagal', () => {
  const rusak = { getItem() { throw new Error('blokir') }, setItem() { throw new Error('blokir') }, removeItem() { throw new Error('blokir') } }
  assert.equal(bacaPerangkat(rusak).tema, 'auto'); assert.doesNotThrow(() => tulisPerangkat(rusak, { tema: 'gelap' }))
})
test('setelan perangkat dipisah dari setelan akun', () => {
  assert.deepEqual(pilahSetelan({ simpel: false, menu: ['home'], bahasa: 'en' }), { perangkat: { simpel: false }, bahasa: 'en', akun: { menu: ['home'] } })
  assert.deepEqual(pilahSetelan({ sembunyi: true }), { perangkat: { sembunyi: true }, bahasa: undefined, akun: null })
})
test('pesan lama dibersihkan dari emoji di depannya', () => {
  assert.equal(rapikanPesan('✅ Data berhasil di-restore!'), 'Data berhasil di-restore!')
  assert.equal(rapikanPesan('⚠️ Izin notifikasi ditolak'), 'Izin notifikasi ditolak')
  assert.equal(rapikanPesan('Selamat datang, Rani! 🎉'), 'Selamat datang, Rani!')
})
