// The words, rolling. This is the only part drawn on every frame, so while it
// plays React is left out of it: the place comes from the engine and goes
// straight onto the layer's transform.
import { memo, useCallback, useEffect, useLayoutEffect, useRef, type PointerEvent, type RefObject } from 'react'
import type { Block } from '../lib/script.ts'
import { blockEdges, flipTransform, offsetOf, placeOf, unflipY } from '../lib/scroll.ts'
import { blocks, hold, jumpTo, place, tick, usePrompter } from '../stores/prompter.ts'
import { COLOURS, sizeFor, useSettings } from '../stores/settings.ts'
import { useScripts } from '../stores/scripts.ts'
import { useT } from '../i18n'

/** How far down the screen the line being read sits. Near the top, so eyes stay near the camera. */
const READING_LINE = 0.24
const LINE_HEIGHT = 1.35
/** Further than this and a press is a drag, not a tap. */
const DRAG_PX = 6

const Words = memo(function Words({ script }: { script: readonly Block[] }) {
  return script.map((b, i) =>
    b.kind === 'text' ? (
      // Each paragraph finds its own direction, so Arabic or Hebrew and English can share a script.
      <p key={i} data-block={i} dir="auto" className="pr-line">{b.text}</p>
    ) : (
      <div key={i} className="pr-pause" aria-hidden="true">• • •</div>
    ),
  )
})

export default function Stage({ win, screenWidth, onTap }: {
  /** The window the words are in. Its own frames are used: this page's stop when it is hidden. */
  win: Window
  screenWidth: number
  /** A tap that isn't a drag. Answer true to have it jump to where it landed. */
  onTap: (e: PointerEvent) => boolean
}) {
  const t = useT()
  // Drawn again when the words change; `blocks()` is already the new script by then.
  useScripts((s) => s.text)
  const { width, colours, size, mirrorH, mirrorV } = useSettings()
  const { mode, count, blank } = usePrompter()
  const box = useRef<HTMLDivElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  const edges = useRef<number[]>([0])
  const drawn = useRef(NaN)
  const px = sizeFor(size, screenWidth)
  const flip = { h: mirrorH, v: mirrorV }

  const draw = useCallback(() => {
    if (!box.current || !layer.current) return
    const y = box.current.clientHeight * READING_LINE - offsetOf(place(), edges.current)
    if (y === drawn.current) return
    drawn.current = y
    layer.current.style.transform = `translate3d(0, ${y}px, 0)`
  }, [])

  const measure = useCallback(() => {
    const el = layer.current
    if (!el) return
    const tops: (number | null)[] = blocks().map(() => null)
    for (const p of el.querySelectorAll<HTMLElement>('[data-block]')) tops[Number(p.dataset.block)] = p.offsetTop
    edges.current = blockEdges(tops, el.scrollHeight)
    drawn.current = NaN
    draw()
  }, [draw])

  // Every render may have changed the layout; so may a font arriving or the window being resized.
  useLayoutEffect(measure)
  useEffect(() => {
    const Observer = (win as Window & typeof globalThis).ResizeObserver
    const watch = new Observer(measure)
    if (layer.current) watch.observe(layer.current)
    if (box.current) watch.observe(box.current)
    return () => watch.disconnect()
  }, [win, measure])

  useEffect(() => {
    let frame = 0
    const run = () => {
      tick()
      draw()
      const { mode: now } = usePrompter.getState()
      frame = now === 'playing' || now === 'countdown' ? win.requestAnimationFrame(run) : 0
    }
    const kick = () => { if (!frame) frame = win.requestAnimationFrame(run) }
    kick()
    const stop = usePrompter.subscribe(kick)
    return () => {
      stop()
      win.cancelAnimationFrame(frame)
    }
  }, [win, draw])

  const drag = useDrag(box, edges, flip, onTap)
  useWheel(box, edges, flip.v)

  const { ink, ground } = COLOURS[colours]
  return (
    <div
      ref={box}
      data-testid="stage"
      className="pr-stage"
      style={{ background: ground, color: ink }}
      {...drag}
    >
      {/* The flip is out here, over the finished picture; the scrolling is inside it. */}
      <div className="pr-flip" data-testid="flip" style={{ transform: flipTransform(flip) }}>
        <div className="pr-text" style={{ width: `${width}%`, left: `${(100 - width) / 2}%`, fontSize: px, lineHeight: LINE_HEIGHT, visibility: blank || mode === 'countdown' ? 'hidden' : undefined }}>
          <div ref={layer} className="pr-layer" data-testid="layer">
            <Words script={blocks()} />
          </div>
        </div>
        {!blank && (
          <div className="pr-marks" aria-hidden="true" style={{ top: `calc(${READING_LINE * 100}% + ${(px * LINE_HEIGHT) / 2}px)` }}>
            <span /><span />
          </div>
        )}
        {mode === 'countdown' && <div className="pr-count" role="timer" data-testid="countdown">{count}</div>}
        {mode === 'ended' && !blank && <div className="pr-end">{t('prompter.end')}</div>}
      </div>
    </div>
  )
}

/** Drag the words to move them; a press that stays put is a tap. */
function useDrag(box: RefObject<HTMLDivElement>, edges: RefObject<number[]>, flip: { h: boolean; v: boolean }, onTap: (e: PointerEvent) => boolean) {
  const press = useRef<{ id: number; y: number; from: number; release: (() => void) | null } | null>(null)
  const end = () => {
    press.current?.release?.()
    press.current = null
  }
  // The window can close mid-drag.
  useEffect(() => end, [])
  return {
    onPointerDown: (e: PointerEvent) => {
      if (e.button !== 0 || press.current) return
      press.current = { id: e.pointerId, y: e.clientY, from: offsetOf(place(), edges.current ?? [0]), release: null }
      e.currentTarget.setPointerCapture(e.pointerId)
    },
    onPointerMove: (e: PointerEvent) => {
      const p = press.current
      if (!p || p.id !== e.pointerId) return
      const moved = e.clientY - p.y
      if (!p.release) {
        if (Math.abs(moved) < DRAG_PX) return
        p.release = hold()
        p.from = offsetOf(place(), edges.current ?? [0])
        p.y = e.clientY
        return
      }
      jumpTo(placeOf(p.from - (flip.v ? -moved : moved), edges.current ?? [0]))
    },
    onPointerUp: (e: PointerEvent) => {
      const p = press.current
      if (!p || p.id !== e.pointerId) return
      const tapped = !p.release
      end()
      const el = box.current
      if (!tapped || !el || !onTap(e)) return
      const y = unflipY(e.clientY - el.getBoundingClientRect().top, el.clientHeight, flip)
      jumpTo(placeOf(offsetOf(place(), edges.current ?? [0]) + y - el.clientHeight * READING_LINE, edges.current ?? [0]))
    },
    onPointerCancel: end,
  }
}

/** A mouse wheel or two fingers on a trackpad. Bound by hand: React's own can't stop the page from moving too. */
function useWheel(box: RefObject<HTMLDivElement>, edges: RefObject<number[]>, upsideDown: boolean) {
  useEffect(() => {
    const el = box.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return // a pinch: the browser's own zoom
      e.preventDefault()
      const by = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY
      jumpTo(placeOf(offsetOf(place(), edges.current ?? [0]) + (upsideDown ? -by : by), edges.current ?? [0]))
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [box, edges, upsideDown])
}
