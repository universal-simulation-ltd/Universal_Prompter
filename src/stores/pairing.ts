// The screen's end of the phone remote: one code, one link, for as long as the
// tab lives. A reload keeps the code, so the phone finds its way back.
import { create } from 'zustand'
import { mintCode, isValidCode } from '../lib/code.ts'
import { decodeCommand, encodeState } from '../lib/protocol.ts'
import { RoomLink, roomUrl, type LinkStatus } from '../lib/room.ts'
import { obey, remoteState, usePrompter } from './prompter.ts'
import { useSettings } from './settings.ts'

const CODE_KEY = 'universal-prompter:pair'

interface PairingState {
  /** Null: the remote is off, and nothing is connected to anything. */
  code: string | null
  status: LinkStatus
}

export const usePairing = create<PairingState>(() => ({ code: null, status: 'connecting' }))

/** Where the room is: the same address as the app. In development Vite passes it on (vite.config.ts). */
export const roomOrigin = (): string => window.location.origin

let link: RoomLink | null = null
let last = ''

/** Tells the phone where things stand, only when that has changed. */
function report(always = false): void {
  if (link?.status !== 'paired') return
  const s = remoteState()
  // While it plays the phone counts the seconds itself, so only a jump is news.
  const news = JSON.stringify({ ...s, at: s.mode === 'playing' ? `playing ${usePrompter.getState().stamp}` : Math.round(s.at) })
  if (!always && news === last) return
  if (link.send(encodeState(s))) last = news
}

let queued = false
function reportSoon(): void {
  if (queued || !link) return
  queued = true
  // A drag is dozens of changes a second; the phone needs the last of them.
  setTimeout(() => { queued = false; report() }, 120)
}
usePrompter.subscribe(reportSoon)
useSettings.subscribe(reportSoon)

function keepCode(code: string | null): void {
  try {
    if (code) sessionStorage.setItem(CODE_KEY, code)
    else sessionStorage.removeItem(CODE_KEY)
  } catch { /* the code just won't outlive a reload */ }
}

export function startPairing(code: string = mintCode()): void {
  if (link) return
  keepCode(code)
  usePairing.setState({ code, status: 'connecting' })
  link = new RoomLink({
    url: roomUrl(code, 'screen', roomOrigin()),
    onStatus: (status) => usePairing.setState({ status }),
    onPaired: () => report(true),
    onMessage: (raw) => {
      const command = decodeCommand(raw)
      if (command) obey(command)
    },
  })
  link.start()
}

export function stopPairing(): void {
  link?.stop()
  link = null
  keepCode(null)
  usePairing.setState({ code: null, status: 'connecting' })
}

export const pairAgain = (): void => link?.again()

/** After a reload: carry on with the code the phone already has. */
export function resumePairing(): void {
  try {
    const code = sessionStorage.getItem(CODE_KEY)
    if (code && isValidCode(code)) startPairing(code)
  } catch { /* no storage, nothing to resume */ }
}
