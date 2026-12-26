// Framer Motion, dimuat hanya bagian yang dipakai. Mengikuti pilihan "kurangi gerakan" di perangkat.
import { LazyMotion, MotionConfig, domMax } from 'motion/react'
import * as m from 'motion/react-m'
const PEGAS = { type: 'spring', stiffness: 520, damping: 40, mass: .8 }
export const Gerak = ({ children }) => <LazyMotion features={domMax} strict><MotionConfig reducedMotion="user" transition={PEGAS}>{children}</MotionConfig></LazyMotion>
// Latar pilihan yang bergeser dari pilihan lama ke pilihan baru. `id` harus sama dalam satu kelompok.
export const Geser = ({ id }) => <m.i className="pilbayang" layoutId={id} aria-hidden />
export const NavTetap = m.nav
