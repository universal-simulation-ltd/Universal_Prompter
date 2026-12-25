// Which key does what on the prompter. Pedals and clickers are keyboards as
// far as a page can tell: they send Page Up / Page Down or the arrows, so the
// keyboard's keys are theirs too. Any key can be given another job in Tune
// this app; only the differences from this list are kept.

export const ACTIONS = ['toggle', 'back', 'forward', 'faster', 'slower', 'start', 'end', 'blank', 'mirror', 'leave'] as const
export type Action = (typeof ACTIONS)[number]
export type KeyMap = Record<string, Action | 'none'>

export const DEFAULT_KEYS: Readonly<KeyMap> = {
  Space: 'toggle',
  PageDown: 'toggle',
  ArrowDown: 'toggle',
  ArrowRight: 'toggle',
  PageUp: 'back',
  ArrowUp: 'back',
  ArrowLeft: 'back',
  '+': 'faster',
  '=': 'faster',
  '-': 'slower',
  _: 'slower',
  Home: 'start',
  End: 'end',
  B: 'blank',
  '.': 'blank',
  M: 'mirror',
  Escape: 'leave',
  // A clicker's "start the slideshow" button. In a browser it reloads the
  // page, so it always has a job here, even when somebody gives it none.
  F5: 'toggle',
}

export interface KeyPress {
  key: string
  ctrlKey?: boolean
  metaKey?: boolean
  altKey?: boolean
}

const MODIFIERS = new Set(['Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'CapsLock', 'Fn', 'Dead', 'Unidentified', 'Process', ''])

/** The key's name as kept and shown, or null for one that can't be given a job. */
export function keyName(e: KeyPress): string | null {
  // Shift is left out on purpose: + needs it on most keyboards.
  if (e.ctrlKey || e.metaKey || e.altKey || MODIFIERS.has(e.key)) return null
  if (e.key === ' ' || e.key === 'Spacebar') return 'Space'
  return [...e.key].length === 1 ? e.key.toUpperCase() : e.key
}

export function actionFor(name: string | null, own: KeyMap): Action | null {
  if (!name) return null
  const action = Object.hasOwn(own, name) ? own[name] : Object.hasOwn(DEFAULT_KEYS, name) ? DEFAULT_KEYS[name] : null
  return !action || action === 'none' ? null : action
}

/** Whether the page must keep this key from the browser even with no job to do. */
export function mustCatch(name: string | null): boolean {
  return name === 'F5'
}

/** Give a key a job. Giving it the one it had anyway leaves nothing to remember. */
export function assignKey(own: KeyMap, name: string, action: Action | 'none'): KeyMap {
  const next = { ...own }
  delete next[name]
  if ((Object.hasOwn(DEFAULT_KEYS, name) ? DEFAULT_KEYS[name] : 'none') !== action) next[name] = action
  return next
}

/** A saved map, with anything that isn't a real job dropped. */
export function readKeyMap(raw: unknown): KeyMap {
  if (typeof raw !== 'object' || raw === null) return {}
  const jobs: readonly unknown[] = [...ACTIONS, 'none']
  return Object.fromEntries(Object.entries(raw).filter(([k, v]) => k.length <= 40 && jobs.includes(v)))
}
