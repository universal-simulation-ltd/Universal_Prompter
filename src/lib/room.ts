// The link between the screen and the remote: one web socket each into a
// pairing room on our server, which passes on whatever either side sends.
// What is sent is in protocol.ts, and it is never the script.
//
// Both sides stay for as long as the page is open, so most of this file is
// about coming back: a phone locks, changes network or is put down for ten
// minutes, and its connection dies without a word. So
//   * `rejoin=1` asks the room to let us take our own old place back;
//   * a ping, answered by the room itself, finds a connection that only looks
//     open, and stops a quiet one being dropped;
//   * the moment the page is looked at again, or the network returns, the
//     connection is checked rather than trusted.
// A room without rejoin still works: a ping it passes on is ignored at the
// other end, and an unanswered one only counts once one has been answered.

export type RoomRole = 'screen' | 'remote'

export type LinkStatus =
  /** First try, nothing known yet. */
  | 'connecting'
  /** In the room, alone. */
  | 'waiting'
  /** Both here. */
  | 'paired'
  /** The connection went; trying again. */
  | 'reconnecting'
  /** Still nothing after LOST_MS. Trying more slowly, and time to say so. */
  | 'lost'
  /** Another device (or tab) took this one's place. It has stopped trying. */
  | 'replaced'

export const PING = 'unisim:ping'
export const PONG = 'unisim:pong'
const REPLACED_CODE = 4001

export const PING_EVERY_MS = 25_000
export const PONG_WITHIN_MS = 6_000
export const LOST_MS = 20_000
const RETRY_MS = [500, 1000, 2000, 4000, 8000]
const LOST_RETRY_MS = 15_000

export function roomUrl(code: string, role: RoomRole, origin: string): string {
  return `${origin.replace(/^http/, 'ws')}/rtc/room?${new URLSearchParams({ code, role, rejoin: '1' })}`
}

export interface RoomLinkOptions {
  url: string
  onStatus(status: LinkStatus): void
  /** Something the other device sent. Text nobody has checked yet: decode it. */
  onMessage(raw: string): void
  /** The pair is complete, for the first time or again: say where things stand. */
  onPaired?(): void
  makeSocket?: (url: string) => WebSocket
}

type Timer = ReturnType<typeof setTimeout>

export class RoomLink {
  status: LinkStatus = 'connecting'
  private ws: WebSocket | null = null
  private closed = false
  private attempts = 0
  private pongs = false
  private retry: Timer | undefined
  private lost: Timer | undefined
  private pinger: Timer | undefined
  private pong: Timer | undefined
  private opening: Timer | undefined
  private unwatch: (() => void) | undefined

  constructor(private readonly o: RoomLinkOptions) {}

  start(): void {
    this.watch()
    this.setStatus('connecting')
    this.armLost()
    this.open()
  }

  send(raw: string): boolean {
    if (this.status !== 'paired' || this.ws?.readyState !== 1) return false
    this.ws.send(raw)
    // A press that got no answer is how a dead connection is usually found out.
    if (!this.pong) this.ping(2500)
    return true
  }

  /** "Try again", "use this phone": start over at once. */
  again(): void {
    if (this.closed) return
    this.watch()
    this.attempts = 0
    this.setStatus('reconnecting')
    this.armLost()
    this.open()
  }

  stop(): void {
    this.closed = true
    this.unwatch?.()
    this.drop('bye')
    clearTimeout(this.lost)
    clearTimeout(this.retry)
  }

  private setStatus(s: LinkStatus): void {
    if (this.closed || this.status === s) return
    this.status = s
    this.o.onStatus(s)
  }

  private open(): void {
    clearTimeout(this.retry)
    this.drop('again')
    let ws: WebSocket
    try {
      ws = (this.o.makeSocket ?? ((url) => new WebSocket(url)))(this.o.url)
    } catch {
      this.goneQuiet()
      return
    }
    this.ws = ws
    const mine = (run: () => void) => () => { if (this.ws === ws) run() }
    // A network that swallows the request would otherwise hold it for minutes.
    this.opening = setTimeout(mine(() => this.goneQuiet()), 10_000)
    ws.onopen = mine(() => {
      clearTimeout(this.opening)
      this.schedulePing()
    })
    ws.onmessage = (e) => { if (this.ws === ws) this.hear(e.data) }
    ws.onclose = (e) => {
      if (this.ws !== ws) return
      if (e.code === REPLACED_CODE) this.replaced()
      else this.goneQuiet()
    }
    // onerror says nothing a page can use, and onclose always follows it.
  }

  private hear(data: unknown): void {
    if (typeof data !== 'string') return
    if (data === PONG) {
      this.pongs = true
      clearTimeout(this.pong)
      this.pong = undefined
      return
    }
    // The room's own messages carry `type`; ours carry `t`.
    let type: unknown
    try { type = (JSON.parse(data) as { type?: unknown } | null)?.type } catch { return }
    if (type === undefined) { if (this.status === 'paired') this.o.onMessage(data) }
    else if (type === 'waiting' || type === 'peer-left') this.arrived('waiting')
    else if (type === 'paired') { this.arrived('paired'); this.o.onPaired?.() }
    else if (type === 'replaced') this.replaced()
  }

  private arrived(status: 'waiting' | 'paired'): void {
    this.attempts = 0
    clearTimeout(this.lost)
    this.lost = undefined
    this.setStatus(status)
  }

  private replaced(): void {
    this.drop('replaced')
    clearTimeout(this.retry)
    clearTimeout(this.lost)
    this.lost = undefined
    this.unwatch?.()
    this.setStatus('replaced')
  }

  /** The connection is down, or as good as. */
  private goneQuiet(): void {
    this.drop('quiet')
    if (this.closed || this.status === 'replaced') return
    if (this.status !== 'lost' && this.status !== 'connecting') this.setStatus('reconnecting')
    if (this.status !== 'lost') this.armLost()
    const delay = this.status === 'lost' ? LOST_RETRY_MS : RETRY_MS[Math.min(this.attempts, RETRY_MS.length - 1)]
    this.attempts++
    clearTimeout(this.retry)
    this.retry = setTimeout(() => this.open(), delay)
  }

  private armLost(): void {
    this.lost ??= setTimeout(() => {
      this.lost = undefined
      this.setStatus('lost')
    }, LOST_MS)
  }

  private schedulePing(): void {
    clearTimeout(this.pinger)
    this.pinger = setTimeout(() => {
      this.ping(PONG_WITHIN_MS)
      this.schedulePing()
    }, PING_EVERY_MS)
  }

  private ping(within: number): void {
    if (this.ws?.readyState !== 1) return
    this.ws.send(PING)
    if (!this.pongs || this.pong) return
    this.pong = setTimeout(() => {
      this.pong = undefined
      this.goneQuiet()
    }, within)
  }

  /** The page is being looked at again, or the network is back. */
  private check = (): void => {
    if (this.closed || (typeof document !== 'undefined' && document.visibilityState === 'hidden')) return
    if (this.ws?.readyState === 1) this.ping(2500)
    else if (this.ws?.readyState !== 0) {
      this.attempts = 0
      this.open()
    }
  }

  private watch(): void {
    if (this.unwatch || typeof window === 'undefined') return
    document.addEventListener('visibilitychange', this.check)
    window.addEventListener('online', this.check)
    window.addEventListener('pageshow', this.check)
    this.unwatch = () => {
      document.removeEventListener('visibilitychange', this.check)
      window.removeEventListener('online', this.check)
      window.removeEventListener('pageshow', this.check)
      this.unwatch = undefined
    }
  }

  private drop(reason: string): void {
    clearTimeout(this.pinger)
    clearTimeout(this.pong)
    clearTimeout(this.opening)
    this.pong = undefined
    const ws = this.ws
    this.ws = null
    if (ws && ws.readyState < 2) try { ws.close(1000, reason) } catch { /* already going */ }
  }
}
