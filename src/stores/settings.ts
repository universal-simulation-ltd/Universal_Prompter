// The person's settings, in this browser only.
import { create } from 'zustand'
import { readKeyMap, type KeyMap } from '../lib/keys.ts'
import { DEFAULT_WPM, clampWpm } from '../lib/scroll.ts'

export const SETTINGS_KEY = 'universal-prompter:settings:v1'

export const SIZES = [20, 24, 28, 32, 36, 40, 48, 56, 64, 72, 80, 96, 112, 128, 144, 160] as const
export const WIDTHS = [40, 50, 60, 70, 80, 90, 100] as const
export const SPEEDS: readonly number[] = Array.from({ length: 53 }, (_, i) => 40 + i * 5)
export const COUNTDOWNS = [0, 3, 5, 10] as const

export const COLOURS = {
  white_on_black: { ink: '#ffffff', ground: '#000000' },
  yellow_on_black: { ink: '#fde047', ground: '#000000' },
  black_on_white: { ink: '#0f172a', ground: '#ffffff' },
  green_on_black: { ink: '#86efac', ground: '#000000' },
} as const
export type ColourName = keyof typeof COLOURS
export const COLOUR_NAMES = Object.keys(COLOURS) as ColourName[]

export interface SettingValues {
  wpm: number
  /** Text size, px. Null: one that suits the screen. */
  size: number | null
  /** The text's share of the screen's width, %. */
  width: number
  colours: ColourName
  countdown: number
  mirrorH: boolean
  mirrorV: boolean
  /** Only the keys somebody changed. */
  keys: KeyMap
}

export const DEFAULTS: SettingValues = {
  wpm: DEFAULT_WPM, size: null, width: 90, colours: 'white_on_black', countdown: 3, mirrorH: false, mirrorV: false, keys: {},
}

const oneOf = <T,>(v: unknown, all: readonly T[], fallback: T): T => (all.includes(v as T) ? (v as T) : fallback)

export function readSettings(raw: unknown): SettingValues {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  return {
    wpm: typeof r.wpm === 'number' ? clampWpm(r.wpm) : DEFAULTS.wpm,
    size: oneOf<number | null>(r.size, SIZES, null),
    width: oneOf<number>(r.width, WIDTHS, DEFAULTS.width),
    colours: oneOf(r.colours, COLOUR_NAMES, DEFAULTS.colours),
    countdown: oneOf<number>(r.countdown, COUNTDOWNS, DEFAULTS.countdown),
    mirrorH: r.mirrorH === true,
    mirrorV: r.mirrorV === true,
    keys: readKeyMap(r.keys),
  }
}

function load(): SettingValues {
  try { return readSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}')) } catch { return DEFAULTS }
}

export const useSettings = create<SettingValues>(() => load())

export function setSettings(patch: Partial<SettingValues>): void {
  useSettings.setState(patch)
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(useSettings.getState())) } catch { /* works for this visit, not kept */ }
}

export const resetSettings = (): void => setSettings(DEFAULTS)

/** The next size up or down from this one. */
export function stepSize(size: number, by: 1 | -1): number {
  const next = by > 0 ? SIZES.find((s) => s > size) : [...SIZES].reverse().find((s) => s < size)
  return next ?? size
}

export function sizeFor(size: number | null, screenWidth: number): number {
  return size ?? (screenWidth < 700 ? 40 : screenWidth < 1100 ? 56 : 72)
}
