// Setiap kalimat di tampilan punya terjemahan Inggris, dan isian {0} di keduanya sama.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import EN from '../src/baru/en.js'
const { parse } = createRequire(import.meta.url)('@babel/parser')

const berkas = readdirSync('src/baru', { recursive: true }).map(f => 'src/baru/' + String(f).replaceAll('\\', '/')).filter(f => /\.jsx?$/.test(f) && !/\/en(-akun)?\.js$/.test(f))
const telusur = (n, f) => { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(x => telusur(x, f)); if (n.type) f(n); for (const k in n) if (k !== 'loc') telusur(n[k], f) }

test('semua kalimat tampilan punya terjemahan Inggris', () => {
  const kurang = []
  for (const f of berkas) telusur(parse(readFileSync(f, 'utf8'), { sourceType: 'module', plugins: ['jsx'] }).program, n => {
    let k = n.type === 'TaggedTemplateExpression' && n.tag.name === 'T' ? n.quasi.quasis.reduce((s, q, i) => s + (i ? `{${i - 1}}` : '') + q.value.cooked, '') : n.type === 'CallExpression' && n.callee.name === 'T' && n.arguments[0]?.type === 'StringLiteral' ? n.arguments[0].value : null
    k = k?.trim(); if (k && /[a-z]/i.test(k) && !(k in EN)) kurang.push(`${f}: ${k}`)
  })
  assert.deepEqual(kurang, [])
})
test('pesan singkat dan galat dari otak aplikasi punya terjemahan', () => {
  const kurang = [...readFileSync('src/App.jsx', 'utf8').matchAll(/(?:showToast|setAuthError|setGoogleAuthError|setRecoveryError|\) return )\(?"([^"]{8,})"/g)].map(m => m[1]).filter(k => / /.test(k) && k !== 'Shopee PayLater' && !(k in EN))
  assert.deepEqual([...new Set(kurang)], [])
})
test('isian di terjemahan sama dengan kalimat aslinya', () => {
  const isian = s => [...new Set([...s.matchAll(/\{(\d+)[|}]/g)].map(m => m[1]))].sort().join()
  assert.deepEqual(Object.entries(EN).filter(([k, v]) => isian(k) !== isian(v)).map(x => x[0]), [])
})
