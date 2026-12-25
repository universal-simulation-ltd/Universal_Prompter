import { describe, expect, it } from 'vitest'
import { DEFAULTS, SPEEDS, readSettings, sizeFor, stepSize } from './settings.ts'

describe('settings', () => {
  it('start with every switch off', () => {
    expect([DEFAULTS.mirrorH, DEFAULTS.mirrorV]).toEqual([false, false])
    expect(DEFAULTS.wpm).toBe(140)
    expect(SPEEDS).toContain(140)
    expect(SPEEDS.at(-1)).toBe(300)
  })
  it('read as a complete, sensible set whatever was stored', () => {
    expect(readSettings(null)).toEqual(DEFAULTS)
    expect(readSettings({ wpm: 9e9, size: 3, width: '80', colours: 'plaid', countdown: 4, mirrorH: 'yes', keys: { A: 'toggle' } })).toEqual({
      ...DEFAULTS, wpm: 300, keys: { A: 'toggle' },
    })
    const mine = { ...DEFAULTS, wpm: 155, size: 96, mirrorV: true }
    expect(readSettings(JSON.parse(JSON.stringify(mine)))).toEqual(mine)
  })
  it('step through the sizes and stop at the ends', () => {
    expect([stepSize(64, 1), stepSize(64, -1), stepSize(160, 1), stepSize(20, -1), stepSize(70, 1)]).toEqual([72, 56, 160, 20, 72])
  })
  it('suit the screen until somebody chooses', () => {
    expect([sizeFor(null, 375), sizeFor(null, 1280), sizeFor(96, 375)]).toEqual([40, 72, 96])
  })
})
