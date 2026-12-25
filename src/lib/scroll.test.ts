import { describe, expect, it } from 'vitest'
import { countWords, parseScript, plainFromMarkdown, scriptTitle, scriptWords, type Block } from './script.ts'
import { Player, Timeline, blockEdges, blockSeconds, clampWpm, clock, flipTransform, offsetOf, placeOf, unflipY } from './scroll.ts'

const words = (n: number): Block => ({ kind: 'text', text: 'word '.repeat(n).trim(), words: n })
const pause: Block = { kind: 'pause', seconds: 2 }

describe('the script', () => {
  it('makes a paragraph of every line that has something on it', () => {
    expect(parseScript('One two.\n\n\r\n  Three. \r\nFour')).toEqual([
      { kind: 'text', text: 'One two.', words: 2 },
      { kind: 'text', text: 'Three.', words: 1 },
      { kind: 'text', text: 'Four', words: 1 },
    ])
  })
  it('holds on [pause] only when it has the line to itself', () => {
    expect(parseScript('a\n [PAUSE] \nsay [pause] here').map((b) => b.kind)).toEqual(['text', 'pause', 'text'])
  })
  it('counts words the way a reader does', () => {
    expect(countWords('It’s 3.5 metres, isn’t it?')).toBe(5)
    expect(countWords('… *** —')).toBe(0)
    expect(countWords('مرحبا بكم في البرنامج')).toBe(4)
    expect(countWords('שלום לכולם')).toBe(2)
    expect(countWords('今日はいい天気です')).toBeGreaterThan(2)
    expect(scriptWords(parseScript('one two\n[pause]\nthree'))).toBe(3)
  })
  it('names a script by its first words', () => {
    expect(scriptTitle('\n[pause]\nHello there\nmore')).toBe('Hello there')
    expect(scriptTitle('a'.repeat(80), 10)).toBe(`${'a'.repeat(10)}…`)
    expect(scriptTitle(' \n')).toBe('')
  })
  it('takes the marks off Markdown and leaves the words', () => {
    expect(plainFromMarkdown('# Title\n\n- **Bold** and *soft*\n> quoted [link](https://x.y)\n---\nsnake_case_name `code`')).toBe(
      'Title\n\nBold and soft\nquoted link\nsnake_case_name code',
    )
  })
})

describe('time', () => {
  it('gives each paragraph its words at the chosen speed', () => {
    expect(blockSeconds(words(140), 140)).toBe(60)
    expect(new Timeline([words(70), pause, words(70)], 140).total).toBe(62)
  })
  it('never gives a line of no words no time', () => {
    expect(blockSeconds({ kind: 'text', text: '***', words: 0 }, 60)).toBe(1)
  })
  it('goes from seconds to a place and back', () => {
    const t = new Timeline([words(10), pause, words(30)], 60)
    for (const s of [0, 0.5, 9.99, 10, 11, 12, 30, 41.5, 42]) expect(t.secondsAt(t.placeAt(s))).toBeCloseTo(s, 9)
    expect(t.placeAt(11)).toEqual({ block: 1, frac: 0.5 })
    expect(t.placeAt(99)).toEqual({ block: 3, frac: 0 })
    expect(t.placeAt(-5)).toEqual({ block: 0, frac: 0 })
  })
  it('keeps a speed in range', () => {
    expect([clampWpm(5), clampWpm(9999), clampWpm(NaN), clampWpm(151.4)]).toEqual([40, 300, 140, 151])
  })
  it('writes a running time', () => {
    expect([clock(0), clock(65), clock(3725), clock(-3), clock(59.6)]).toEqual(['0:00', '1:05', '1:02:05', '0:00', '1:00'])
  })
})

describe('playing', () => {
  const script = [words(10), pause, words(20)]
  it('is where the clock says, however rarely it is asked', () => {
    const smooth = new Player(script, 60)
    const slowed = new Player(script, 60)
    smooth.play(1000)
    slowed.play(1000)
    for (let t = 1000; t <= 16_000; t += 16) smooth.place(t)
    expect(slowed.place(16_000)).toEqual(smooth.place(16_000))
    expect(slowed.seconds(16_000)).toBe(15)
  })
  it('stops at the end and starts again from the top', () => {
    const p = new Player(script, 60)
    p.play(0)
    expect(p.atEnd(31_999)).toBe(false)
    expect(p.atEnd(60_000)).toBe(true)
    expect(p.seconds(60_000)).toBe(32)
    p.pause(60_000)
    p.play(61_000)
    expect(p.seconds(61_000)).toBe(0)
  })
  it('holds its place while paused', () => {
    const p = new Player(script, 60)
    p.play(0)
    p.pause(4000)
    expect(p.seconds(50_000)).toBe(4)
    p.play(50_000)
    expect(p.seconds(51_000)).toBe(5)
  })
  it('keeps the same word on the line when the speed changes', () => {
    const p = new Player(script, 60)
    p.play(0)
    const before = p.place(5000)
    p.setWpm(120, 5000)
    expect(p.place(5000)).toEqual(before)
    expect(p.place(6000).frac - before.frac).toBeCloseTo(0.2, 9)
    p.setWpm(60, 11_000)
    expect(p.playing).toBe(true)
  })
  it('keeps its place in a pause when the speed changes', () => {
    const p = new Player(script, 60)
    p.play(0)
    p.setWpm(200, 11_000)
    expect(p.place(11_000)).toEqual({ block: 1, frac: 0.5 })
  })
  it('goes back to the start of the paragraph, then to the one before', () => {
    const p = new Player(script, 60)
    p.jump({ block: 2, frac: 0.5 }, 0)
    p.back(0)
    expect(p.place(0)).toEqual({ block: 2, frac: 0 })
    p.back(0)
    expect(p.place(0)).toEqual({ block: 0, frac: 0 })
    p.back(0)
    expect(p.place(0)).toEqual({ block: 0, frac: 0 })
  })
  it('goes back into the last paragraph from the end, and from a pause to the one before it', () => {
    const p = new Player(script, 60)
    p.jump({ block: 3, frac: 0 }, 0)
    p.back(0)
    expect(p.place(0)).toEqual({ block: 2, frac: 0 })
    p.jump({ block: 1, frac: 0.9 }, 0)
    p.back(0)
    expect(p.place(0)).toEqual({ block: 0, frac: 0 })
  })
  it('goes forward past a pause, and to the end after the last', () => {
    const p = new Player(script, 60)
    p.forward(0)
    expect(p.place(0).block).toBe(2)
    p.forward(0)
    expect(p.atEnd(0)).toBe(true)
  })
  it('has nothing to play in an empty script', () => {
    const p = new Player([], 60)
    p.play(0)
    p.back(0)
    p.forward(0)
    expect([p.playing, p.total, p.place(0)]).toEqual([false, 0, { block: 0, frac: 0 }])
  })
})

describe('pixels', () => {
  const edges = blockEdges([0, null, 200], 600)
  it('gives a pause no height', () => {
    expect(edges).toEqual([0, 200, 200, 600])
    expect(offsetOf({ block: 1, frac: 0 }, edges)).toBe(200)
    expect(offsetOf({ block: 1, frac: 1 }, edges)).toBe(200)
  })
  it('scrolls each paragraph over its own height', () => {
    expect(offsetOf({ block: 0, frac: 0.5 }, edges)).toBe(100)
    expect(offsetOf({ block: 2, frac: 0.5 }, edges)).toBe(400)
    expect(offsetOf({ block: 3, frac: 0 }, edges)).toBe(600)
  })
  it('never moves backwards or leaps as time passes', () => {
    const p = new Player([words(10), pause, words(20)], 120)
    p.play(0)
    let last = 0
    for (let t = 0; t <= 20_000; t += 16) {
      const y = offsetOf(p.place(t), edges)
      expect(y).toBeGreaterThanOrEqual(last)
      expect(y - last).toBeLessThan(2)
      last = y
    }
    expect(last).toBe(600)
  })
  it('reads the same in twice the size: the place is the same, the pixels double', () => {
    const p = new Player([words(10), pause, words(20)], 120)
    p.play(0)
    const twice = edges.map((e) => e * 2)
    for (const t of [0, 1234, 5600, 9000]) expect(offsetOf(p.place(t), twice)).toBeCloseTo(offsetOf(p.place(t), edges) * 2, 9)
  })
  it('finds the place under a finger', () => {
    for (const y of [0, 50, 199, 200, 399, 599]) expect(offsetOf(placeOf(y, edges), edges)).toBeCloseTo(y, 9)
    expect(placeOf(-40, edges)).toEqual({ block: 0, frac: 0 })
    expect(placeOf(9999, edges)).toEqual({ block: 3, frac: 0 })
    expect(placeOf(10, blockEdges([], 0))).toEqual({ block: 0, frac: 0 })
  })
})

describe('mirrors', () => {
  it('turns the picture over, one way or both', () => {
    expect(flipTransform({ h: false, v: false })).toBe('none')
    expect(flipTransform({ h: true, v: false })).toBe('scale(-1, 1)')
    expect(flipTransform({ h: true, v: true })).toBe('scale(-1, -1)')
  })
  it('puts a tap back where the text thinks it is', () => {
    expect(unflipY(100, 800, { h: true, v: false })).toBe(100)
    expect(unflipY(100, 800, { h: false, v: true })).toBe(700)
  })
})
