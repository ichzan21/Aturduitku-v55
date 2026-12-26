import { forwardRef } from 'react'
import kepala from './assets/oyen-kepala.webp'
// Oyen yang bisa bergerak. Kepalanya gambar asli, badannya digambar per bagian supaya kaki, tangan, dan ekornya bisa berayun.
// Kelas: diam, lari, loncat. Arah kiri memakai --arah: -1.
const G = '#3d1109', O = '#fdb35a', S = '#e8823a'
const Kaki = ({ k }) => <g className={'kaki ' + k}><path d="M0 0V30" stroke={G} strokeWidth="38" /><g className="betis"><path d="M0 0V24" stroke={G} strokeWidth="34" /><path d="M-3 32h16" stroke={G} strokeWidth="32" /><path d="M0 0V24" stroke={O} strokeWidth="22" /><path d="M-3 32h16" stroke={O} strokeWidth="20" /><path d="M10 27v9M18 28v7" stroke={G} strokeWidth="3.5" /><path d="M-10 10h9M-10 18h7" stroke={S} strokeWidth="5" /></g><path d="M0 0V30" stroke={O} strokeWidth="26" /><path d="M-11 12h10" stroke={S} strokeWidth="5" /></g>
const Tangan = ({ k }) => <g className={'tangan ' + k}><path d="M0 0V24" stroke={G} strokeWidth="32" /><g className="lengan"><path d="M0 0V24" stroke={G} strokeWidth="32" /><circle cy="28" r="18" fill={G} stroke="none" /><path d="M0 0V22" stroke={O} strokeWidth="20" /><circle cy="28" r="12" fill={O} stroke="none" /></g><path d="M0 0V24" stroke={O} strokeWidth="20" /><path d="M-8 10h8M-8 18h7" stroke={S} strokeWidth="4.5" /></g>
export const Lari = forwardRef(({ gaya = 'diam', className = '', ...p }, ref) => <span className={`pelari ${gaya} ${className}`} ref={ref} aria-hidden {...p}><svg viewBox="0 0 300 330" fill="none" strokeLinecap="round" strokeLinejoin="round"><g className="tubuh">
  <g className="ekor"><path d="M0 0C-30 8-58-4-54-34c1-10 5-18 10-22" stroke={G} strokeWidth="36" /><path d="M0 0C-30 8-58-4-54-34c1-10 5-18 10-22" stroke={O} strokeWidth="24" /><path d="M-22-9l-5 20M-44-16l-17 11M-46-38l-17-2" stroke={S} strokeWidth="8" strokeLinecap="butt" /></g>
  <Tangan k="jauh" /><Kaki k="jauh" />
  <path d="M112 178h76l12 70q-24 26-50 26t-50-26z" fill={O} stroke={G} strokeWidth="7" />
  <path d="M114 176h72l16 62-30 16-19-17-22 19-31-17z" fill="#7d32bf" stroke={G} strokeWidth="7" />
  <path d="M130 176l21 34 22-34z" fill={O} stroke={G} strokeWidth="4" /><path d="M128 176l-9 18 18 5-2 8 16 5-19-36zM174 176l9 18-17 5 2 8-15 5 18-36z" fill="#b265f6" stroke={G} strokeWidth="3" />
  <circle cx="152" cy="220" r="4.5" fill="#ffd21f" stroke={G} strokeWidth="2.5" /><path d="M168 224l17-4 2 11-17 4z" fill="#b265f6" stroke={G} strokeWidth="3" />
  <Kaki k="kdekat" /><g className="kpl"><image href={kepala} x="32" y="0" width="236" height="187.5" /></g><Tangan k="kdekat" /></g></svg></span>)
