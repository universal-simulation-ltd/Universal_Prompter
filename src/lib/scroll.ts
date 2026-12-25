// The scroll engine. No page in here: words, seconds and heights go in, a
// place in the script comes out.
//
// The one rule: WHERE THE TEXT IS COMES FROM THE CLOCK. Nothing is added per
// frame, so a window that was slowed down, covered or hidden is in the right
// place the moment it draws again.
//
// A place is a block and how far through it, never a number of pixels, so it
// survives a change of text size, width or window. Each paragraph takes its
// words at the chosen speed and is scrolled over its own height in that time:
// bigger text moves faster on screen and is read at the same pace.

import type { Block } from './script.ts'

export interface Place {
  /** Index into the blocks; `blocks.length` is the end. */
  block: number
  /** 0 to 1, how far through that block. */
  frac: number
}

export const MIN_WPM = 40
export const MAX_WPM = 300
export const DEFAULT_WPM = 140

export function clampWpm(wpm: number): number {
  return Number.isFinite(wpm) ? Math.min(MAX_WPM, Math.max(MIN_WPM, Math.round(wpm))) : DEFAULT_WPM
}

/** A line with no words in it ("***") still takes one word's time, or it would be jumped over. */
export function blockSeconds(block: Block, wpm: number): number {
  return block.kind === 'pause' ? block.seconds : (Math.max(1, block.words) * 60) / wpm
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

export class Timeline {
  /** When each block starts; one more for the end. */
  private readonly starts: number[]
  readonly total: number

  constructor(readonly blocks: readonly Block[], readonly wpm: number) {
    let t = 0
    this.starts = blocks.map((b) => {
      const at = t
      t += blockSeconds(b, wpm)
      return at
    })
    this.starts.push(t)
    this.total = t
  }

  placeAt(seconds: number): Place {
    const n = this.blocks.length
    if (n === 0 || seconds >= this.total) return { block: n, frac: 0 }
    if (!(seconds > 0)) return { block: 0, frac: 0 }
    let lo = 0
    let hi = n - 1
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1
      if (this.starts[mid] <= seconds) lo = mid
      else hi = mid - 1
    }
    return { block: lo, frac: clamp01((seconds - this.starts[lo]) / (this.starts[lo + 1] - this.starts[lo])) }
  }

  secondsAt({ block, frac }: Place): number {
    const n = this.blocks.length
    if (block >= n) return this.total
    if (block < 0) return 0
    return this.starts[block] + clamp01(frac) * (this.starts[block + 1] - this.starts[block])
  }
}

/** How far into a paragraph "back" still means the one before it. */
const BACK_GRACE_SECONDS = 2

/**
 * A script being played: started, paused, moved about in, sped up. `now` is
 * always passed in, in milliseconds, from a clock that only goes forward.
 */
export class Player {
  private timeline: Timeline
  private anchorSeconds = 0
  private anchorAt = 0
  private running = false

  constructor(readonly blocks: readonly Block[], wpm: number = DEFAULT_WPM) {
    this.timeline = new Timeline(blocks, clampWpm(wpm))
  }

  get wpm(): number { return this.timeline.wpm }
  get total(): number { return this.timeline.total }
  get playing(): boolean { return this.running }

  seconds(now: number): number {
    const s = this.running ? this.anchorSeconds + Math.max(0, now - this.anchorAt) / 1000 : this.anchorSeconds
    return Math.min(this.total, Math.max(0, s))
  }

  placeAt(seconds: number): Place {
    return this.timeline.placeAt(seconds)
  }

  place(now: number): Place {
    return this.timeline.placeAt(this.seconds(now))
  }

  atEnd(now: number): boolean {
    return this.seconds(now) >= this.total
  }

  play(now: number): void {
    if (this.running || this.blocks.length === 0) return
    if (this.atEnd(now)) this.anchorSeconds = 0
    this.anchorAt = now
    this.running = true
  }

  pause(now: number): void {
    this.anchorSeconds = this.seconds(now)
    this.anchorAt = now
    this.running = false
  }

  /** The words on the reading line stay where they are; only the pace changes. */
  setWpm(wpm: number, now: number): void {
    const place = this.place(now)
    this.timeline = new Timeline(this.blocks, clampWpm(wpm))
    this.jump(place, now)
  }

  jump(place: Place, now: number): void {
    this.anchorSeconds = this.timeline.secondsAt(place)
    this.anchorAt = now
  }

  /** To the start of this paragraph, or of the one before when only just into this one. */
  back(now: number): void {
    const here = this.place(now)
    const into = this.seconds(now) - this.timeline.secondsAt({ block: here.block, frac: 0 })
    let i = Math.min(here.block, this.blocks.length - 1)
    const stay = here.block < this.blocks.length && this.blocks[i].kind === 'text' && into > BACK_GRACE_SECONDS
    if (!stay) {
      if (here.block < this.blocks.length) i--
      while (i > 0 && this.blocks[i].kind !== 'text') i--
    }
    this.jump({ block: Math.max(0, i), frac: 0 }, now)
  }

  /** To the start of the next paragraph, or the end after the last. */
  forward(now: number): void {
    let i = this.place(now).block + 1
    while (i < this.blocks.length && this.blocks[i].kind !== 'text') i++
    this.jump({ block: Math.min(i, this.blocks.length), frac: 0 }, now)
  }
}

// ── places and pixels ────────────────────────────────────────────────────────

/**
 * Where each block begins, in pixels from the top of the text, plus the end.
 * `tops` has a number for each text block and null for each pause: a pause
 * takes no room, so the scroll stands still for it with the next paragraph on
 * the reading line. A paragraph runs to the top of the next, its gap included,
 * so the text never jumps.
 */
export function blockEdges(tops: readonly (number | null)[], end: number): number[] {
  const edges = new Array<number>(tops.length + 1)
  edges[tops.length] = end
  for (let i = tops.length - 1; i >= 0; i--) edges[i] = tops[i] ?? edges[i + 1]
  return edges
}

export function offsetOf({ block, frac }: Place, edges: readonly number[]): number {
  const last = edges.length - 1
  if (block >= last) return edges[last]
  if (block < 0) return edges[0]
  return edges[block] + clamp01(frac) * (edges[block + 1] - edges[block])
}

export function placeOf(offset: number, edges: readonly number[]): Place {
  const last = edges.length - 1
  if (last <= 0 || offset >= edges[last]) return { block: Math.max(0, last), frac: 0 }
  if (offset <= edges[0]) return { block: 0, frac: 0 }
  let i = 0
  while (i < last - 1 && edges[i + 1] <= offset) i++
  const span = edges[i + 1] - edges[i]
  return { block: i, frac: span > 0 ? clamp01((offset - edges[i]) / span) : 0 }
}

// ── mirrors ──────────────────────────────────────────────────────────────────

export interface Flip { h: boolean; v: boolean }

/**
 * The flip goes on a box the size of the screen, OUTSIDE the box that scrolls:
 * the letters are laid out first and the finished picture is turned over, so
 * joined Arabic letters and numbers inside a Hebrew line come through whole.
 */
export function flipTransform({ h, v }: Flip): string {
  return h || v ? `scale(${h ? -1 : 1}, ${v ? -1 : 1})` : 'none'
}

/** A height on screen, as the unflipped text sees it. */
export function unflipY(y: number, height: number, flip: Flip): number {
  return flip.v ? height - y : y
}

/** m:ss, or h:mm:ss, for a running time. */
export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  const mm = Math.floor(s / 60) % 60
  const h = Math.floor(s / 3600)
  const ss = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(mm).padStart(2, '0')}:${ss}` : `${mm}:${ss}`
}
