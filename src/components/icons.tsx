// Plain line icons, 24 by 24, in the colour of the words beside them.
import type { ReactNode } from 'react'

function Icon({ children, size = 20 }: { children: ReactNode; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  )
}
type P = { size?: number }

export const PlayIcon = (p: P) => <Icon {...p}><path d="M7 4.5v15l12-7.5z" fill="currentColor" /></Icon>
export const PauseIcon = (p: P) => <Icon {...p}><path d="M8 5v14M16 5v14" strokeWidth={4} /></Icon>
export const BackIcon = (p: P) => <Icon {...p}><path d="M12 19V7M6 12l6-6 6 6M6 3h12" /></Icon>
export const ForwardIcon = (p: P) => <Icon {...p}><path d="M12 5v12M6 12l6 6 6-6M6 21h12" /></Icon>
export const RestartIcon = (p: P) => <Icon {...p}><path d="M4 4v6h6M4.6 10a8 8 0 1 1-.6 4.5" /></Icon>
export const MirrorIcon = (p: P) => <Icon {...p}><path d="M12 3v18M8 7l-5 10h5zM16 7l5 10h-5z" /></Icon>
export const BlankIcon = (p: P) => <Icon {...p}><rect x="3" y="5" width="18" height="12" rx="2" fill="currentColor" /><path d="M9 21h6" /></Icon>
export const CloseIcon = (p: P) => <Icon {...p}><path d="M6 6l12 12M18 6L6 18" /></Icon>
export const PlusIcon = (p: P) => <Icon {...p}><path d="M12 5v14M5 12h14" /></Icon>
export const MinusIcon = (p: P) => <Icon {...p}><path d="M5 12h14" /></Icon>
export const PhoneIcon = (p: P) => <Icon {...p}><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M11 18h2" /></Icon>
export const FloatIcon = (p: P) => <Icon {...p}><path d="M21 11V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h5" /><rect x="13" y="14" width="8" height="6" rx="1.5" fill="currentColor" /></Icon>
export const FileIcon = (p: P) => <Icon {...p}><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6" /></Icon>
export const CopyIcon = (p: P) => <Icon {...p}><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></Icon>
export const BinIcon = (p: P) => <Icon {...p}><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></Icon>

/** A speed dial: the needle says how fast. The wheel's picture over each number. */
export function DialIcon({ at, size = 32 }: { at: number; size?: number }) {
  const angle = Math.PI * (1 - Math.min(1, Math.max(0, at)))
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} fill="none" strokeWidth={2.5} strokeLinecap="round" aria-hidden="true">
      <path d="M5 21a11 11 0 0 1 22 0" stroke="currentColor" opacity={0.45} />
      <path className="u-wheel-acc" d={`M16 21L${(16 + 8 * Math.cos(angle)).toFixed(1)} ${(21 - 8 * Math.sin(angle)).toFixed(1)}`} stroke="currentColor" />
    </svg>
  )
}

/** Letters at a size, for the text-size wheel. */
export function SizeIcon({ at }: { at: number }) {
  return (
    <svg viewBox="0 0 32 32" width={32} height={32} aria-hidden="true">
      <text x="16" y="25" textAnchor="middle" fontSize={10 + 14 * at} fontWeight={700} fill="currentColor">A</text>
    </svg>
  )
}

/** Lines between two margins, for the width wheel. */
export function WidthIcon({ percent }: { percent: number }) {
  const w = (24 * percent) / 100
  return (
    <svg viewBox="0 0 32 32" width={32} height={32} strokeWidth={2.5} strokeLinecap="round" stroke="currentColor" aria-hidden="true">
      {[10, 16, 22].map((y) => <path key={y} d={`M${16 - w / 2} ${y}h${w}`} />)}
    </svg>
  )
}
