import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LOST_MS, PING, PING_EVERY_MS, PONG, PONG_WITHIN_MS, RoomLink, roomUrl, type LinkStatus } from './room.ts'

class FakeSocket {
  static all: FakeSocket[] = []
  readyState = 0
  sent: string[] = []
  onopen?: () => void
  onmessage?: (e: { data: unknown }) => void
  onclose?: (e: { code: number }) => void
  constructor(readonly url: string) { FakeSocket.all.push(this) }
  send(m: string) { this.sent.push(m) }
  close() { this.readyState = 3 }
  open() { this.readyState = 1; this.onopen?.() }
  say(m: unknown) { this.onmessage?.({ data: typeof m === 'string' ? m : JSON.stringify(m) }) }
  die(code = 1006) { this.readyState = 3; this.onclose?.({ code }) }
}
const last = () => FakeSocket.all[FakeSocket.all.length - 1]

let seen: LinkStatus[]
let heard: string[]
let paired: number
let link: RoomLink

beforeEach(() => {
  vi.useFakeTimers()
  FakeSocket.all = []
  seen = []
  heard = []
  paired = 0
  link = new RoomLink({
    url: 'wss://x/rtc/room',
    onStatus: (s) => seen.push(s),
    onMessage: (m) => heard.push(m),
    onPaired: () => paired++,
    makeSocket: (url) => new FakeSocket(url) as unknown as WebSocket,
  })
  link.start()
})
afterEach(() => {
  link.stop()
  vi.useRealTimers()
})

function pair() {
  last().open()
  last().say({ type: 'paired', role: 'remote', peerRole: 'screen' })
}

describe('the link to the room', () => {
  it('asks to be let back in, and names itself', () => {
    expect(roomUrl('ABC234', 'remote', 'https://opensource.unisim.co.uk')).toBe('wss://opensource.unisim.co.uk/rtc/room?code=ABC234&role=remote&rejoin=1')
  })
  it('waits, pairs and carries messages', () => {
    last().open()
    last().say({ type: 'waiting' })
    expect(link.send('early')).toBe(false)
    last().say({ type: 'paired' })
    expect(seen).toEqual(['waiting', 'paired'])
    expect(paired).toBe(1)
    expect(link.send('{"t":"cmd"}')).toBe(true)
    last().say({ t: 'state' })
    expect(heard).toEqual(['{"t":"state"}'])
  })
  it('passes on nothing that isn’t a message', () => {
    pair()
    for (const m of [PING, 'junk', { type: 'something-new' }]) last().say(m)
    last().onmessage?.({ data: new ArrayBuffer(2) })
    expect(heard).toEqual([])
  })
  it('comes back by itself when the connection dies', () => {
    pair()
    last().die()
    expect(link.status).toBe('reconnecting')
    vi.advanceTimersByTime(500)
    expect(FakeSocket.all).toHaveLength(2)
    pair()
    expect(link.status).toBe('paired')
    expect(paired).toBe(2)
  })
  it('says so after a while, and keeps trying', () => {
    pair()
    last().die()
    for (let i = 0; i < 20 && link.status !== 'lost'; i++) {
      vi.advanceTimersByTime(1000)
      if (last().readyState === 0) last().die()
    }
    expect(link.status).toBe('lost')
    const tries = FakeSocket.all.length
    for (let i = 0; i < 16 && FakeSocket.all.length === tries; i++) vi.advanceTimersByTime(1000)
    expect(FakeSocket.all.length).toBeGreaterThan(tries)
    pair()
    expect(link.status).toBe('paired')
    vi.advanceTimersByTime(LOST_MS)
    expect(link.status).toBe('paired')
  })
  it('says so when it never got in at all', () => {
    vi.advanceTimersByTime(LOST_MS)
    expect(link.status).toBe('lost')
  })
  it('gives up on a connection that is only half there', () => {
    pair()
    vi.advanceTimersByTime(PING_EVERY_MS)
    expect(last().sent).toEqual([PING])
    last().say(PONG)
    vi.advanceTimersByTime(PING_EVERY_MS + PONG_WITHIN_MS)
    expect(link.status).toBe('reconnecting')
  })
  it('doesn’t mind a room that never answers a ping', () => {
    pair()
    vi.advanceTimersByTime(PING_EVERY_MS * 5)
    expect(link.status).toBe('paired')
    expect(FakeSocket.all).toHaveLength(1)
  })
  it('stops when another device takes its place, until asked', () => {
    pair()
    last().say({ type: 'replaced' })
    expect(link.status).toBe('replaced')
    vi.advanceTimersByTime(120_000)
    expect(FakeSocket.all).toHaveLength(1)
    link.again()
    expect(FakeSocket.all).toHaveLength(2)
    pair()
    expect(link.status).toBe('paired')
  })
  it('knows it was replaced from the close alone', () => {
    pair()
    last().die(4001)
    expect(link.status).toBe('replaced')
  })
  it('hears nothing from a connection it has left', () => {
    pair()
    const old = last()
    old.die()
    vi.advanceTimersByTime(500)
    pair()
    old.say({ type: 'replaced' })
    old.die(4001)
    expect(link.status).toBe('paired')
  })
  it('goes back to waiting when the other device leaves', () => {
    pair()
    last().say({ type: 'peer-left' })
    expect(link.status).toBe('waiting')
  })
  it('stays gone once stopped', () => {
    pair()
    link.stop()
    vi.advanceTimersByTime(60_000)
    expect(FakeSocket.all).toHaveLength(1)
  })
})
