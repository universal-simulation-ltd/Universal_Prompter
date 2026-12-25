import { describe, expect, it } from 'vitest'
import { SCRIPTS_KEY, backupText, isBlank, mergeScripts, newId, putScript, readBackup, readScripts, removeScripts, type Store } from './library.ts'

function memory(start?: string): Store {
  const kept = new Map(start === undefined ? [] : [[SCRIPTS_KEY, start]])
  return { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v) }
}

describe('saved scripts', () => {
  it('keeps them newest first, one of each', () => {
    const store = memory()
    putScript(store, { id: 'a', text: 'one', at: 1 })
    putScript(store, { id: 'b', text: 'two', at: 2 })
    putScript(store, { id: 'a', text: 'one again', at: 3 })
    expect(readScripts(store).map((s) => [s.id, s.text])).toEqual([['a', 'one again'], ['b', 'two']])
  })
  it('lets two tabs save without losing each other’s work', () => {
    const store = memory()
    putScript(store, { id: 'tab-1', text: 'x', at: 1 })
    putScript(store, { id: 'tab-2', text: 'y', at: 2 })
    expect(readScripts(store)).toHaveLength(2)
  })
  it('gives the example’s place to the first real script', () => {
    const store = memory()
    putScript(store, { id: 'eg', text: 'example', at: 1, example: true })
    expect(readScripts(store)[0].example).toBe(true)
    putScript(store, { id: 'a', text: 'mine', at: 2 })
    expect(readScripts(store).map((s) => s.id)).toEqual(['a'])
  })
  it('deletes several at once', () => {
    const store = memory()
    for (const id of ['a', 'b', 'c']) putScript(store, { id, text: id, at: 1 })
    expect(removeScripts(store, ['a', 'c']).map((s) => s.id)).toEqual(['b'])
  })
  it('reads what makes sense out of a damaged store', () => {
    expect(readScripts(memory('{oops'))).toEqual([])
    expect(readScripts(memory('{"a":1}'))).toEqual([])
    expect(readScripts(memory('[null,{"id":"a","text":"ok"},{"id":"b"},4]'))).toEqual([{ id: 'a', text: 'ok', at: 0 }])
  })
  it('says so when the browser won’t keep it', () => {
    const full: Store = { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError') } }
    expect(() => putScript(full, { id: 'a', text: 'x', at: 1 })).toThrow()
  })
  it('makes ids that don’t repeat', () => {
    expect(new Set(Array.from({ length: 100 }, newId)).size).toBe(100)
  })
  it('knows a script with nothing to read', () => {
    expect([isBlank(' \n '), isBlank('hi')]).toEqual([true, false])
  })
})

describe('back up and restore', () => {
  it('comes back as it went, without the example', () => {
    const file = backupText([{ id: 'a', text: 'שלום\nhi', at: 5 }, { id: 'eg', text: 'x', at: 1, example: true }])
    expect(readBackup(file)).toEqual([{ id: 'a', text: 'שלום\nhi', at: 5 }])
  })
  it('refuses a file that isn’t one', () => {
    for (const text of ['', 'hello', '{}', 'null', '{"app":"other","scripts":[]}']) expect(readBackup(text)).toBeNull()
  })
  it('keeps the newer of two copies and loses nothing', () => {
    const store = memory()
    putScript(store, { id: 'a', text: 'new here', at: 9 })
    putScript(store, { id: 'b', text: 'old here', at: 1 })
    mergeScripts(store, [{ id: 'a', text: 'old there', at: 2 }, { id: 'b', text: 'new there', at: 5 }, { id: 'c', text: 'only there', at: 3 }])
    expect(readScripts(store).map((s) => s.text)).toEqual(['new here', 'new there', 'only there'])
  })
})
