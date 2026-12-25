// The scripts on the page: the list, and the one in the box.
import { create } from 'zustand'
import { SCRIPTS_KEY, isBlank, mergeScripts, newId, putScript, readScripts, removeScripts, type Script } from '../lib/library.ts'

interface ScriptsState {
  scripts: Script[]
  /** The one in the box. Not in the list until something is typed. */
  id: string
  text: string
  /** The browser refused to keep the last change. */
  failed: boolean
}

function first(scripts: Script[]): Pick<ScriptsState, 'id' | 'text'> {
  return scripts.length ? { id: scripts[0].id, text: scripts[0].text } : { id: newId(), text: '' }
}

const stored = (): Script[] => {
  try { return readScripts(localStorage) } catch { return [] }
}

export const useScripts = create<ScriptsState>(() => {
  const scripts = stored()
  return { scripts, ...first(scripts), failed: false }
})

/** Runs a change that writes to storage, and says so when the browser won't have it. */
function change(write: () => Script[]): boolean {
  try {
    useScripts.setState({ scripts: write(), failed: false })
    return true
  } catch {
    useScripts.setState({ failed: true })
    return false
  }
}

let pending: ReturnType<typeof setTimeout> | undefined

function saveNow(): void {
  clearTimeout(pending)
  if (pending === undefined) return
  pending = undefined
  const { id, text, scripts } = useScripts.getState()
  const known = scripts.find((s) => s.id === id)
  if (known ? known.text === text : isBlank(text)) return
  change(() => putScript(localStorage, { id, text, at: Date.now() }))
}

export function typeScript(text: string): void {
  useScripts.setState({ text })
  clearTimeout(pending)
  pending = setTimeout(saveNow, 300)
}

export function openScript(id: string): void {
  saveNow()
  const s = useScripts.getState().scripts.find((x) => x.id === id)
  if (s) useScripts.setState({ id: s.id, text: s.text })
}

export function newScript(): void {
  saveNow()
  useScripts.setState({ id: newId(), text: '' })
}

export function addScripts(texts: readonly string[]): void {
  saveNow()
  let at = Date.now()
  const added = texts.filter((t) => !isBlank(t)).map((text) => ({ id: newId(), text, at: at++ }))
  if (!added.length) return
  if (change(() => added.reduce<Script[]>((_, s) => putScript(localStorage, s), []))) openScript(added[added.length - 1].id)
}

export function addExample(text: string): void {
  const s: Script = { id: newId(), text, at: Date.now(), example: true }
  if (change(() => putScript(localStorage, s))) useScripts.setState({ id: s.id, text })
}

/** Deletes, and hands back what was deleted so it can be undone. */
export function deleteScripts(ids: readonly string[]): Script[] {
  saveNow()
  const gone = useScripts.getState().scripts.filter((s) => ids.includes(s.id))
  if (change(() => removeScripts(localStorage, ids)) && ids.includes(useScripts.getState().id)) {
    useScripts.setState(first(useScripts.getState().scripts))
  }
  return gone
}

export function restoreScripts(scripts: readonly Script[]): boolean {
  saveNow()
  return change(() => mergeScripts(localStorage, scripts))
}

if (typeof window !== 'undefined') {
  // Closed, or put away on a phone, mid-sentence.
  window.addEventListener('pagehide', saveNow)
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow() })
  // Another tab changed them.
  window.addEventListener('storage', (e) => {
    if (e.key !== SCRIPTS_KEY && e.key !== null) return
    const scripts = stored()
    const { id, text } = useScripts.getState()
    const theirs = scripts.find((s) => s.id === id)
    // What is being typed here wins over what was saved there.
    useScripts.setState({ scripts, text: theirs && pending === undefined ? theirs.text : text })
  })
}
