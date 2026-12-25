// Everything that is ever sent between the screen and the remote.
//
// The messages pass through our server, so the rule is in the types: numbers,
// switches and names from a fixed list. No field can hold a word of the
// script, its title or anything else somebody typed. `encode*` writes only the
// fields below, whatever it is handed, and `decode*` drops anything that isn't
// one of them.

import { MAX_WPM, MIN_WPM } from './scroll.ts'

export const COMMANDS = ['toggle', 'back', 'forward', 'restart', 'blank', 'mirror'] as const
export type SimpleCommand = (typeof COMMANDS)[number]
export type Command = { c: SimpleCommand } | { c: 'speed'; wpm: number }

export const MODES = ['empty', 'ready', 'countdown', 'playing', 'paused', 'ended'] as const
export type Mode = (typeof MODES)[number]

export interface RemoteState {
  mode: Mode
  wpm: number
  /** Seconds into the script when this was sent, and its whole length, at `wpm`. */
  at: number
  total: number
  blank: boolean
  mirror: boolean
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const inRange = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi
const DAY = 86_400

function parse(raw: unknown): Record<string, unknown> | null {
  if (typeof raw !== 'string' || raw.length > 500) return null
  try {
    const v: unknown = JSON.parse(raw)
    return isObject(v) ? v : null
  } catch {
    return null
  }
}

export function encodeCommand(command: Command): string {
  return JSON.stringify(command.c === 'speed' ? { t: 'cmd', c: 'speed', wpm: Number(command.wpm) } : { t: 'cmd', c: command.c })
}

export function decodeCommand(raw: unknown): Command | null {
  const m = parse(raw)
  if (m?.t !== 'cmd') return null
  if (m.c === 'speed') return inRange(m.wpm, MIN_WPM, MAX_WPM) ? { c: 'speed', wpm: Math.round(m.wpm) } : null
  const c = COMMANDS.find((known) => known === m.c)
  return c ? { c } : null
}

const tenths = (n: number) => Math.round(Number(n) * 10) / 10

export function encodeState(s: RemoteState): string {
  return JSON.stringify({
    t: 'state',
    mode: MODES.find((m) => m === s.mode) ?? 'empty',
    wpm: Number(s.wpm),
    at: tenths(s.at),
    total: tenths(s.total),
    blank: s.blank === true,
    mirror: s.mirror === true,
  })
}

export function decodeState(raw: unknown): RemoteState | null {
  const m = parse(raw)
  if (m?.t !== 'state') return null
  const mode = MODES.find((known) => known === m.mode)
  if (!mode || !inRange(m.wpm, MIN_WPM, MAX_WPM) || !inRange(m.at, 0, DAY) || !inRange(m.total, 0, DAY)) return null
  return { mode, wpm: m.wpm, at: m.at, total: m.total, blank: m.blank === true, mirror: m.mirror === true }
}
