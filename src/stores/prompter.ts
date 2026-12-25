// The prompter: the script being played, and everything that can be done to
// it. The buttons, the keys and the remote all come through here, so they can
// never disagree.
import { create } from 'zustand'
import type { Command, Mode, RemoteState } from '../lib/protocol.ts'
import type { Action } from '../lib/keys.ts'
import { parseScript } from '../lib/script.ts'
import { Player, clampWpm, type Place } from '../lib/scroll.ts'
import { useScripts } from './scripts.ts'
import { setSettings, useSettings } from './settings.ts'

export type Where = 'page' | 'float'

interface PrompterState {
  /** Where the words are showing, or null when the scripts page is all there is. */
  open: Where | null
  mode: Mode
  /** The number on screen while counting down. */
  count: number
  blank: boolean
  /** Goes up whenever the place moved or the script changed: time to redraw. */
  stamp: number
}

export const now = (): number => performance.now()

let player = new Player(parseScript(useScripts.getState().text), useSettings.getState().wpm)
let countdownEnds = 0
let countdownFor = 0

const resting = (): Mode => (player.blocks.length === 0 ? 'empty' : 'ready')

export const usePrompter = create<PrompterState>(() => ({ open: null, mode: resting(), count: 0, blank: false, stamp: 0 }))

const get = usePrompter.getState
const redraw = (patch: Partial<PrompterState> = {}) => usePrompter.setState((s) => ({ ...patch, stamp: s.stamp + 1 }))

export const blocks = () => player.blocks
export const place = (): Place => player.place(now())
export const total = (): number => player.total
export const elapsed = (): number => player.seconds(now())

// The words changed in the box. A script already on screen keeps its place.
useScripts.subscribe((s, before) => {
  if (s.text === before.text) return
  const next = new Player(parseScript(s.text), useSettings.getState().wpm)
  const same = s.id === before.id && get().open !== null && next.blocks.length > 0
  if (same) {
    next.jump(player.place(now()), now())
    if (player.playing) next.play(now())
    player = next
    redraw(get().mode === 'empty' ? { mode: 'ready' } : {})
  } else {
    player = next
    redraw({ mode: resting(), count: 0 })
  }
})

useSettings.subscribe((s, before) => {
  if (s.wpm === before.wpm) return
  player.setWpm(s.wpm, now())
  redraw()
})

/** What the clock has done since last time. Called every frame, and by a slow timer for a page that gets no frames. */
export function tick(): void {
  const { mode, count } = get()
  if (mode === 'countdown') {
    const left = countdownEnds - now()
    if (left <= 0) {
      player.play(countdownEnds)
      redraw({ mode: 'playing', count: 0 })
    } else if (Math.ceil(left / 1000) !== count) usePrompter.setState({ count: Math.ceil(left / 1000) })
  } else if (mode === 'playing' && player.atEnd(now())) {
    player.pause(now())
    redraw({ mode: 'ended' })
  }
}

let timer: ReturnType<typeof setInterval> | undefined
usePrompter.subscribe(({ mode }) => {
  const busy = mode === 'countdown' || mode === 'playing'
  if (busy) timer ??= setInterval(tick, 250)
  else { clearInterval(timer); timer = undefined }
})

// ── what can be done ─────────────────────────────────────────────────────────

/** From the top, after the countdown. */
export function restart(): void {
  if (player.blocks.length === 0) return
  player.pause(now())
  player.jump({ block: 0, frac: 0 }, now())
  countdownFor = useSettings.getState().countdown * 1000
  if (!countdownFor) {
    player.play(now())
    redraw({ mode: 'playing', count: 0, blank: false })
    return
  }
  countdownEnds = now() + countdownFor
  redraw({ mode: 'countdown', count: countdownFor / 1000, blank: false })
}

export function openPrompter(where: Where): void {
  redraw({ open: where })
  restart()
}

export function leave(): void {
  player.pause(now())
  player.jump({ block: 0, frac: 0 }, now())
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
  redraw({ open: null, mode: resting(), count: 0, blank: false })
}

export function toggle(): void {
  const { mode } = get()
  if (mode === 'empty') return
  if (mode === 'playing') {
    player.pause(now())
    redraw({ mode: 'paused' })
  } else if (mode === 'countdown') {
    redraw({ mode: 'ready', count: 0 })
  } else if (mode === 'paused') {
    player.play(now())
    redraw({ mode: 'playing' })
  } else restart()
}

/** After a jump: playing carries on, the end is no longer the end, and a countdown is called off. */
function moved(): void {
  const { mode } = get()
  if (mode === 'playing') redraw()
  else if (mode === 'empty') redraw()
  else redraw({ mode: player.atEnd(now()) ? 'ended' : elapsed() > 0 ? 'paused' : 'ready', count: 0 })
}

export function jumpTo(to: Place): void {
  player.jump(to, now())
  moved()
}

export const jumpToSeconds = (seconds: number): void => jumpTo(player.placeAt(seconds))

/** Dragging: the scroll waits for the hand, then carries on. */
export function hold(): () => void {
  const was = get().mode === 'playing'
  if (was) player.pause(now())
  return () => {
    if (!was || get().mode !== 'playing') return
    if (player.atEnd(now())) redraw({ mode: 'ended' })
    else player.play(now())
    redraw()
  }
}

export const setSpeed = (wpm: number): void => setSettings({ wpm: clampWpm(wpm) })

/** Any key, button or pedal. False when there was nothing for it to do here. */
export function act(action: Action): boolean {
  if (get().open === null) return false
  const { wpm, mirrorH } = useSettings.getState()
  switch (action) {
    case 'toggle': toggle(); break
    case 'back': player.back(now()); moved(); break
    case 'forward': player.forward(now()); moved(); break
    case 'start': jumpTo({ block: 0, frac: 0 }); break
    case 'end': jumpTo({ block: player.blocks.length, frac: 0 }); break
    case 'faster': setSpeed(wpm + 5); break
    case 'slower': setSpeed(wpm - 5); break
    case 'blank': usePrompter.setState((s) => ({ blank: !s.blank })); break
    case 'mirror': setSettings({ mirrorH: !mirrorH }); break
    case 'leave': leave(); break
  }
  return true
}

// ── the remote ───────────────────────────────────────────────────────────────

export function obey(command: Command): void {
  if (command.c === 'speed') return setSpeed(command.wpm)
  if (command.c === 'mirror') return setSettings({ mirrorH: !useSettings.getState().mirrorH })
  const open = get().open !== null
  // Pressing play on the phone while the computer shows its scripts starts the one in the box.
  if (!open) { if ((command.c === 'toggle' || command.c === 'restart') && player.blocks.length) openPrompter('page') }
  else if (command.c === 'restart') restart()
  else act(command.c)
}

export function remoteState(): RemoteState {
  const { mode, blank } = get()
  const { wpm, mirrorH } = useSettings.getState()
  return { mode, wpm, at: elapsed(), total: player.total, blank, mirror: mirrorH }
}
