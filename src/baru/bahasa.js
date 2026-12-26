// Kalimat ditulis dalam bahasa Indonesia di kode, dan menjadi kunci terjemahannya di en.js.
// T`Sisa ${n} hari` mencari kunci "Sisa {0} hari". Isi {0|day|days} memilih bentuk tunggal atau jamak.
import { createElement, Fragment } from 'react'
import EN from './en.js'

export let bhs = 'id'
export const pakaiBahasa = b => { bhs = b === 'en' ? 'en' : 'id' }
const polos = v => v == null || v === true || v === false ? '' : v
export const T = (k, ...isi) => {
  const kunci = typeof k === 'string' ? k : k.reduce((a, x, i) => a + (i ? `{${i - 1}}` : '') + x, '')
  const [, kiri, inti, kanan] = kunci.match(/^(\s*)([\s\S]*?)(\s*)$/)
  const pola = kiri + (bhs === 'en' ? EN[inti] ?? inti : inti) + kanan
  if (!isi.length) return pola
  const bagian = pola.split(/(\{\d+(?:\|[^|}]*\|[^}]*)?\})/).map(p => {
    const m = p.match(/^\{(\d+)(?:\|([^|}]*)\|([^}]*))?\}$/); if (!m) return p
    return m[2] === undefined ? isi[m[1]] : Math.abs(Number(isi[m[1]])) === 1 ? m[2] : m[3]
  })
  return isi.some(v => v && typeof v === 'object') ? bagian.map((v, i) => createElement(Fragment, { key: i }, v)) : bagian.map(polos).join('')
}
