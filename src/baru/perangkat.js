// Pilihan yang hanya berlaku di perangkat ini. Kuncinya sama dengan aplikasi sebelumnya, jadi pilihan lama tetap terbaca.
const K = { tema: 'aturduitku_dark', sembunyi: 'aturduitku_blur', simpel: 'aturduitku_simple_mode', aktif: 'aturduitku_dompet_aktif' }
export const bacaPerangkat = g => {
  const b = k => { try { return g.getItem(K[k]) } catch { return null } }, aktif = b('aktif')
  return { tema: { 1: 'gelap', 0: 'terang' }[b('tema')] || 'auto', sembunyi: b('sembunyi') === '1', simpel: b('simpel') === '1', aktif: aktif == null ? null : isNaN(aktif) ? aktif : Number(aktif) }
}
export const tulisPerangkat = (g, isi) => {
  for (const [k, v] of Object.entries(isi)) try {
    if (k === 'tema') v === 'auto' ? g.removeItem(K.tema) : g.setItem(K.tema, v === 'gelap' ? '1' : '0')
    else if (k === 'aktif') v == null ? g.removeItem(K.aktif) : g.setItem(K.aktif, v)
    else if (K[k]) g.setItem(K[k], v ? '1' : '0')
  } catch { /* penyimpanan diblokir browser */ }
}
export const pilahSetelan = ({ bahasa, ...set }) => {
  const p = {}, a = {}
  for (const [k, v] of Object.entries(set)) (k in K ? p : a)[k] = v
  return { perangkat: p, bahasa, akun: Object.keys(a).length ? a : null }
}
export const rapikanPesan = t => String(t || '').replace(/^[\p{Extended_Pictographic}\ufe0f\u200d\s]+|[\p{Extended_Pictographic}\ufe0f\u200d\s]+$/gu, '')
