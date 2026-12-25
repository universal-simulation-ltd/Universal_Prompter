import { describe, expect, it } from 'vitest'
import { DEFAULT_KEYS, actionFor, assignKey, keyName, mustCatch, readKeyMap, type Action } from './keys.ts'

const press = (key: string) => actionFor(keyName({ key }), {})

describe('keys, pedals and clickers', () => {
  it('does what the plan says out of the box', () => {
    const want: [Action, string[]][] = [
      ['toggle', [' ', 'PageDown', 'ArrowDown', 'ArrowRight', 'F5']],
      ['back', ['PageUp', 'ArrowUp', 'ArrowLeft']],
      ['faster', ['+', '=']],
      ['slower', ['-', '_']],
      ['start', ['Home']],
      ['end', ['End']],
      ['blank', ['b', 'B', '.']],
      ['mirror', ['m', 'M']],
      ['leave', ['Escape']],
    ]
    for (const [action, keys] of want) for (const key of keys) expect(press(key), key).toBe(action)
    expect(press('q')).toBeNull()
    expect(press('toString')).toBeNull()
  })
  it('leaves the browser its own shortcuts', () => {
    expect(keyName({ key: 'm', metaKey: true })).toBeNull()
    expect(keyName({ key: '+', ctrlKey: true })).toBeNull()
    expect(keyName({ key: 'Shift' })).toBeNull()
  })
  it('gives a pedal’s key another job, and forgets it when put back', () => {
    const own = assignKey({}, 'PageDown', 'forward')
    expect(own).toEqual({ PageDown: 'forward' })
    expect(actionFor('PageDown', own)).toBe('forward')
    expect(actionFor('ArrowDown', own)).toBe('toggle')
    expect(assignKey(own, 'PageDown', 'toggle')).toEqual({})
    expect(actionFor('B', assignKey({}, 'B', 'none'))).toBeNull()
    expect(assignKey({}, 'Q', 'none')).toEqual({})
  })
  it('always keeps F5 from reloading the page', () => {
    expect(mustCatch('F5')).toBe(true)
    expect(mustCatch('Q')).toBe(false)
  })
  it('reads back only real jobs', () => {
    expect(readKeyMap({ A: 'toggle', B: 'format-disk', C: 3 })).toEqual({ A: 'toggle' })
    expect(readKeyMap('nonsense')).toEqual({})
    expect(Object.keys(DEFAULT_KEYS).length).toBeGreaterThan(10)
  })
})
