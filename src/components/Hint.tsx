// A line of help with a ✕ beside it. Put away, it stays away in this browser.
import { useState, type ReactNode } from 'react'
import { CloseIcon } from './icons.tsx'
import { useT } from '../i18n'

const HINTS_KEY = 'universal-prompter:hints:v1'

function putAway(): string[] {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(HINTS_KEY) ?? '[]')
    return Array.isArray(kept) ? kept.filter((id) => typeof id === 'string') : []
  } catch { return [] }
}

export default function Hint({ id, className = '', children }: { id: string; className?: string; children: ReactNode }) {
  const t = useT()
  const [gone, setGone] = useState(() => putAway().includes(id))
  if (gone) return null
  const close = () => {
    setGone(true)
    try { localStorage.setItem(HINTS_KEY, JSON.stringify([...new Set([...putAway(), id])])) } catch { /* gone for this visit */ }
  }
  return (
    <div className={`pr-hint ${className}`} data-testid={`hint-${id}`}>
      <div>{children}</div>
      <button type="button" aria-label={t('common.close')} onClick={close}><CloseIcon size={16} /></button>
    </div>
  )
}
