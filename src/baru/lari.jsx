import { forwardRef } from 'react'
import { oyenLari } from './oyen-lari.js'
// Oyen yang bisa bergerak. Kepalanya gambar asli, badannya digambar per bagian supaya kaki, tangan, dan ekornya bisa berayun.
// Kelas: diam, lari, loncat. Arah kiri memakai --arah: -1.
const ISI = { __html: oyenLari }
export const Lari = forwardRef(({ gaya = 'diam', className = '', ...p }, ref) => <span className={`pelari ${gaya} ${className}`} ref={ref} aria-hidden {...p} dangerouslySetInnerHTML={ISI} />)
