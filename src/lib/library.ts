// The scripts, kept in this browser's own storage and nowhere else.
//
// Every change reads the list back first and writes one change into it, so two
// tabs of the app don't undo each other's work.
//
// `universal-prompter:scripts:v1` is read by other apps on the same address
// too, so its shape only ever grows.

import { parseScript } from './script.ts'

export const SCRIPTS_KEY = 'universal-prompter:scripts:v1'

export interface Script {
  id: string
  text: string
  /** When it was last changed, ms. */
  at: number
  /** The app's own example, not something the person wrote. */
  example?: true
}

export type Store = Pick<Storage, 'getItem' | 'setItem'>

export const newId = (): string => {
  // randomUUID needs https; a phone testing over plain http on the same network has none.
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function readScript(v: unknown): Script | null {
  if (typeof v !== 'object' || v === null) return null
  const { id, text, at, example } = v as Record<string, unknown>
  if (typeof id !== 'string' || !id || typeof text !== 'string') return null
  return { id, text, at: typeof at === 'number' && Number.isFinite(at) ? at : 0, ...(example === true ? { example: true as const } : {}) }
}

export function readScripts(store: Store): Script[] {
  try {
    const raw: unknown = JSON.parse(store.getItem(SCRIPTS_KEY) ?? '[]')
    return Array.isArray(raw) ? raw.map(readScript).filter((s) => s !== null) : []
  } catch {
    return []
  }
}

/** Newest first. Throws when the browser won't keep it (full, or storage switched off). */
function write(store: Store, scripts: Script[]): Script[] {
  const sorted = [...scripts].sort((a, b) => b.at - a.at)
  store.setItem(SCRIPTS_KEY, JSON.stringify(sorted))
  return sorted
}

/** Save one script. The first real one takes the example's place. */
export function putScript(store: Store, script: Script): Script[] {
  const others = readScripts(store).filter((s) => s.id !== script.id && (script.example || !s.example))
  return write(store, [...others, script])
}

export function removeScripts(store: Store, ids: readonly string[]): Script[] {
  return write(store, readScripts(store).filter((s) => !ids.includes(s.id)))
}

// ── back up and restore ──────────────────────────────────────────────────────

const BACKUP_APP = 'universal-prompter'

export function backupText(scripts: readonly Script[]): string {
  return JSON.stringify({ app: BACKUP_APP, version: 1, scripts: scripts.filter((s) => !s.example) }, null, 2)
}

/** The scripts in a backup file, or null when it isn't one. */
export function readBackup(text: string): Script[] | null {
  try {
    const v = JSON.parse(text) as { app?: unknown; scripts?: unknown }
    if (v?.app !== BACKUP_APP || !Array.isArray(v.scripts)) return null
    return v.scripts.map(readScript).filter((s) => s !== null && !s.example) as Script[]
  } catch {
    return null
  }
}

/** Put a backup back beside what is here. Of two copies of one script, the newer stays. */
export function mergeScripts(store: Store, incoming: readonly Script[]): Script[] {
  const byId = new Map(readScripts(store).filter((s) => !s.example || incoming.length === 0).map((s) => [s.id, s]))
  for (const s of incoming) {
    const here = byId.get(s.id)
    if (!here || s.at > here.at) byId.set(s.id, s)
  }
  return write(store, [...byId.values()])
}

export const isBlank = (text: string): boolean => parseScript(text).length === 0
