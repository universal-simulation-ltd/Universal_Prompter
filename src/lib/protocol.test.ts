import { describe, expect, it } from 'vitest'
import { COMMANDS, decodeCommand, decodeState, encodeCommand, encodeState, type Command, type RemoteState } from './protocol.ts'

const state: RemoteState = { mode: 'playing', wpm: 140, at: 12.34, total: 90, blank: false, mirror: true }

describe('what the remote may say', () => {
  it('carries every command', () => {
    for (const c of COMMANDS) expect(decodeCommand(encodeCommand({ c }))).toEqual({ c })
    expect(decodeCommand(encodeCommand({ c: 'speed', wpm: 155 }))).toEqual({ c: 'speed', wpm: 155 })
  })
  it('is ignored when it isn’t a known command', () => {
    for (const raw of [
      '', 'unisim:ping', 'null', '[]', '{"t":"cmd"}', '{"t":"cmd","c":"eval"}', '{"t":"cmd","c":"constructor"}', '{"c":"toggle"}',
      '{"t":"cmd","c":"speed"}', '{"t":"cmd","c":"speed","wpm":"140"}', '{"t":"cmd","c":"speed","wpm":1e9}', '{"t":"cmd","c":"speed","wpm":0}',
      '{"type":"paired"}', `{"t":"cmd","c":"toggle","x":"${'a'.repeat(600)}"}`, new ArrayBuffer(4), 7, undefined,
    ]) expect(decodeCommand(raw), String(raw)).toBeNull()
  })
})

describe('what the screen says back', () => {
  it('carries where the script is', () => {
    expect(decodeState(encodeState(state))).toEqual({ ...state, at: 12.3 })
  })
  it('can’t carry words, whatever it is handed', () => {
    const leaky = { ...state, title: 'SECRET', script: 'SECRET', mode: 'SECRET', wpm: 'SECRET', blank: 'SECRET' } as unknown as RemoteState
    expect(encodeState(leaky)).not.toContain('SECRET')
    expect(encodeCommand({ c: 'speed', wpm: 'SECRET', note: 'SECRET' } as unknown as Command)).not.toContain('SECRET')
  })
  it('is ignored when it makes no sense', () => {
    const with_ = (over: object) => JSON.stringify({ t: 'state', ...state, ...over })
    expect(decodeState(with_({}))).not.toBeNull()
    for (const over of [{ mode: 'x' }, { wpm: -1 }, { at: -1 }, { total: 1e12 }, { at: null }, { t: 'cmd' }]) expect(decodeState(with_(over))).toBeNull()
  })
})
