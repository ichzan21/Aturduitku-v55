// Adegan layar pemuatan: Oyen memasukkan koin dari dua tumpukan ke dompet sampai penuh, dompet menutup, lalu berulang.
// Semua gerak ada di pemuat.css dan memakai satu putaran yang sama (--p).
const G = '#3d1109', O = '#fdb35a', S = '#e8823a', U = '#7d32bf', K = '#ffc93f', KT = '#a8620c'
const koin = (x, y) => `<circle cx="${x}" cy="${y}" r="15" fill="${K}" stroke="${G}" stroke-width="5" /><path d="M${x} ${y - 5}v10" stroke="${KT}" stroke-width="4" />`
const keping = (y, k) => `<g class="keping ${k}"><rect x="-10" y="${y}" width="44" height="13" rx="6.5" fill="${K}" stroke="${G}" stroke-width="5" /><path d="M4 ${y + 6.5}h16" stroke="${KT}" stroke-width="3" /></g>`
// Sisi kanan adalah cermin sisi kiri; kelasnya membedakan giliran.
const sisi = (k, isi) => `<g class="${k}"${k === 'kn' ? ' transform="translate(360 0) scale(-1 1)"' : ''}>${isi}</g>`
const tumpuk = keping(278, 'dua') + keping(265, 'satu')
const lengan = `<g class="lenganM"><g class="genggam">${koin(-96, 0)}</g><path d="M0 0H-74" stroke="${G}" stroke-width="35" /><path d="M0 0H-74" stroke="${O}" stroke-width="22" /><path d="M-42-11v8M-53-11v7" stroke="${S}" stroke-width="5" /><path d="M-84-4h7M-84 5h7" stroke="${G}" stroke-width="3.5" /></g>`
const mata = (x, y) => `<circle cx="${x}" cy="${y}" r="18.5" fill="${O}" />`
export const oyenDompet = `<svg class="dompetM" viewBox="0 0 392 312" fill="none" stroke-linecap="round" stroke-linejoin="round"><g transform="translate(16 12)">
<ellipse cx="180" cy="292" rx="186" ry="7" fill="#140a2e" />
${sisi('kr', tumpuk)}${sisi('kn', tumpuk)}
<g class="oyenM"><path d="M96 262v-46q6-40 48-42h72q42 2 48 42v46z" fill="${U}" stroke="${G}" stroke-width="7" /><g class="kepalaM"><image href="/oyen-kepala.webp" x="62" y="2" width="236" height="187.5" /><g class="kedip">${mata(139.5, 117)}${mata(223, 109.5)}<path d="M127 118q12 9 25 0M210 111q12 8 25-1" stroke="${G}" stroke-width="6" /></g><g class="girang">${mata(139.5, 117)}${mata(223, 109.5)}<path d="M127 122q12-17 25-1M210 115q12-17 25-2" stroke="${G}" stroke-width="6.5" /></g></g></g>
<g class="kantong"><path d="M66 206q0-20 20-20h188q20 0 20 20v40H66z" fill="#3b1470" stroke="${G}" stroke-width="7" />
<g class="isiM">${koin(104, 208)}${koin(256, 208)}${koin(142, 206)}${koin(218, 206)}${koin(180, 204)}${koin(123, 216)}${koin(161, 216)}${koin(199, 216)}${koin(237, 216)}</g>
${sisi('kr', `<g class="jatuh">${koin(106, 135)}</g>`)}${sisi('kn', `<g class="jatuh">${koin(106, 135)}</g>`)}</g>
${sisi('kr', lengan)}${sisi('kn', lengan)}
<g class="kantong"><path d="M60 214h240v54q0 22-22 22H82q-22 0-22-22z" fill="${U}" stroke="${G}" stroke-width="7" /><path d="M72 227h216M72 236v30q0 12 12 12h192q12 0 12-12v-30" stroke="#ffb46b" stroke-width="3" stroke-dasharray="9 8" />
<g class="tutupM"><path d="M60 218v-14q0-22 22-22h196q22 0 22 22v14q0 26-40 28H100q-40-2-40-28z" fill="#9443da" stroke="${G}" stroke-width="7" /><path d="M73 214q0 19 30 20h154q30-1 30-20" stroke="#ffb46b" stroke-width="3" stroke-dasharray="9 8" /></g>
<circle cx="180" cy="247" r="12" fill="${K}" stroke="${G}" stroke-width="5" /></g>
<g class="kilauM"><path d="M40 176l-16-10M58 154l-9-17M320 176l16-10M302 154l9-17" stroke="#ffd07f" stroke-width="7" /></g>
</g></svg>`
