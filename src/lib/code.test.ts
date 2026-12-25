import { describe, expect, it, vi } from 'vitest'
import { isValidCode, mintCode, normaliseCode, remoteUrl } from './code.ts'

describe('the pairing code', () => {
  it('is six characters nobody can misread, and the room takes it', () => {
    for (let i = 0; i < 300; i++) {
      const code = mintCode()
      expect(code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/)
      expect(isValidCode(code)).toBe(true)
    }
  })
  it('is drawn from the secure generator', () => {
    const secure = vi.spyOn(globalThis.crypto, 'getRandomValues')
    const weak = vi.spyOn(Math, 'random')
    mintCode()
    expect(secure).toHaveBeenCalledOnce()
    expect(weak).not.toHaveBeenCalled()
    vi.restoreAllMocks()
  })
  it('reads what people type and paste', () => {
    expect(normaliseCode(' abc 234 ')).toBe('ABC234')
    expect(normaliseCode('abc-234')).toBe('ABC234')
    expect(normaliseCode('https://opensource.unisim.co.uk/prompter/?c=ABC234&remote=1')).toBe('ABC234')
    expect(normaliseCode('https://opensource.unisim.co.uk/prompter/')).toBe('')
  })
  it('makes a link that opens the remote', () => {
    expect(remoteUrl('ABC234', 'https://opensource.unisim.co.uk/prompter/?x=1#y')).toBe(
      'https://opensource.unisim.co.uk/prompter/?c=ABC234&remote=1',
    )
  })
})
