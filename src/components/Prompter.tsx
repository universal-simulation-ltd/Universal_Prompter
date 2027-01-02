// The prompter screen: the words, and a thin strip of controls that gets out
// of the way. The same screen fills the page or a floating window.
import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { WheelSheet } from '@unisim/sdk'
import Stage from './Stage.tsx'
import Hint from './Hint.tsx'
import { BackIcon, BlankIcon, CloseIcon, DialIcon, ForwardIcon, MinusIcon, MirrorIcon, PauseIcon, PlayIcon, PlusIcon, RestartIcon } from './icons.tsx'
import { useAwake } from '../lib/awake.ts'
import type { Action } from '../lib/keys.ts'
import { MAX_WPM, MIN_WPM, clock } from '../lib/scroll.ts'
import { act, elapsed, jumpToSeconds, restart, setSpeed, total, usePrompter } from '../stores/prompter.ts'
import { usePrompterKeys } from '../stores/usePrompterKeys.ts'
import { SPEEDS, setSettings, sizeFor, stepSize, useSettings } from '../stores/settings.ts'
import { useT } from '../i18n'

const HIDE_AFTER_MS = 2500

/** The width the text is sized for. A low window (a frame, a short float) gets a phone's text, or it holds two lines. */
const widthFor = (win: Window): number => (win.innerHeight < 420 ? Math.min(win.innerWidth, 699) : win.innerWidth)

export default function Prompter({ win, float = false, className }: { win: Window; float?: boolean; className?: string }) {
  const t = useT()
  const { mode } = usePrompter()
  const { size, wpm, mirrorH } = useSettings()
  const [screenWidth, setScreenWidth] = useState(() => widthFor(win))
  const [picking, setPicking] = useState(false)
  const maySleep = useAwake(true, win.document)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onResize = () => setScreenWidth(widthFor(win))
    win.addEventListener('resize', onResize)
    return () => win.removeEventListener('resize', onResize)
  }, [win])

  usePrompterKeys(win, picking)
  useEffect(() => { root.current?.focus({ preventScroll: true }) }, [])

  // ── the strip comes and goes ──
  const [nudged, setNudged] = useState(true)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  const nudge = useCallback(() => {
    setNudged(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setNudged(false), HIDE_AFTER_MS)
  }, [])
  useEffect(() => {
    nudge()
    return () => clearTimeout(timer.current)
  }, [nudge])
  const busy = mode === 'playing' || mode === 'countdown'
  const shown = nudged || !busy || picking

  // With a finger, the first tap only brings the controls back.
  const onTap = (e: PointerEvent) => {
    const jump = shown || e.pointerType === 'mouse'
    nudge()
    return jump && mode !== 'countdown'
  }

  const px = sizeFor(size, screenWidth)
  const does = (action: Action) => () => { act(action) }
  return (
    <div
      ref={root}
      tabIndex={-1}
      role="region"
      aria-label={t('prompter.label')}
      data-testid="prompter"
      className={`pr-prompter ${className ?? ''}`}
      data-controls={shown ? 'shown' : 'hidden'}
      onPointerMove={(e) => { if (e.pointerType === 'mouse') nudge() }}
      onFocus={(e) => { if (e.target !== e.currentTarget) nudge() }}
      // Focus left on a clicked button would give it the next Space.
      onPointerUp={(e) => { if ((e.target as Element).closest('.pr-strip button')) { nudge(); root.current?.focus({ preventScroll: true }) } }}
    >
      <Stage win={win} screenWidth={screenWidth} onTap={onTap} />
      <div className="pr-strip" data-testid="strip">
        {maySleep && <Hint id="awake" className="pr-note">{t('prompter.no_awake')}</Hint>}
        <Progress win={win} />
        <div className="pr-buttons">
          <Key label={t('prompter.leave')} onClick={does('leave')}><CloseIcon /></Key>
          <Key label={t('prompter.restart')} onClick={restart} wide><RestartIcon /></Key>
          <Key label={t('prompter.back')} onClick={does('back')}><BackIcon /></Key>
          <Key label={t(busy ? 'prompter.pause' : 'prompter.play')} onClick={does('toggle')} main testId="play">{busy ? <PauseIcon /> : <PlayIcon />}</Key>
          <Key label={t('prompter.forward')} onClick={does('forward')} wide><ForwardIcon /></Key>
          {float ? (
            <span className="pr-pair">
              <Key label={t('prompter.slower')} onClick={does('slower')}><MinusIcon /></Key>
              <span className="tabular-nums">{wpm}</span>
              <Key label={t('prompter.faster')} onClick={does('faster')}><PlusIcon /></Key>
            </span>
          ) : (
            <Key label={`${t('prompter.speed')}: ${t('common.wpm', { wpm })}`} onClick={() => setPicking(true)} testId="speed">
              <DialIcon at={(wpm - MIN_WPM) / (MAX_WPM - MIN_WPM)} size={24} />
              <span className="tabular-nums">{wpm}</span>
            </Key>
          )}
          <span className="pr-pair">
            <Key label={t('prompter.smaller')} onClick={() => setSettings({ size: stepSize(px, -1) })}><span className="text-sm font-bold" aria-hidden="true">A</span></Key>
            <Key label={t('prompter.bigger')} onClick={() => setSettings({ size: stepSize(px, 1) })}><span className="text-xl font-bold" aria-hidden="true">A</span></Key>
          </span>
          <Key label={t('prompter.mirror')} onClick={does('mirror')} pressed={mirrorH} wide><MirrorIcon /></Key>
          <Key label={t('prompter.blank')} onClick={does('blank')} wide><BlankIcon /></Key>
        </div>
      </div>
      {picking && (
        <WheelSheet
          title={t('prompter.speed')}
          label={t('prompter.speed')}
          values={SPEEDS}
          value={wpm}
          same={(a, b) => Math.abs(a - b) < 2.5}
          format={String}
          icon={(v) => <DialIcon at={(v - MIN_WPM) / (MAX_WPM - MIN_WPM)} />}
          onChange={setSpeed}
          onClose={() => setPicking(false)}
        />
      )}
    </div>
  )
}

function Key({ label, onClick, children, main, wide, pressed, testId }: {
  label: string
  onClick: () => void
  children: ReactNode
  main?: boolean
  /** Left out where there is little room: the keyboard and the remote still have it. */
  wide?: boolean
  pressed?: boolean
  testId?: string
}) {
  return (
    <button type="button" className="pr-key" data-main={main} data-wide={wide} aria-label={label} title={label} aria-pressed={pressed} onClick={onClick} data-testid={testId}>
      {children}
    </button>
  )
}

/** How far through, and how long is left. Counts for itself, a few times a second. */
function Progress({ win }: { win: Window }) {
  const t = useT()
  const { mode, stamp } = usePrompter()
  const [, again] = useState(0)
  useEffect(() => {
    if (mode !== 'playing') return
    const id = win.setInterval(() => again((n) => n + 1), 250)
    return () => win.clearInterval(id)
  }, [win, mode])
  const all = total()
  const at = elapsed()
  const left = t('prompter.left', { time: clock(all - at) })
  return (
    <div className="pr-progress" data-stamp={stamp}>
      <input
        type="range"
        min={0}
        max={1000}
        value={all ? Math.round((at / all) * 1000) : 0}
        aria-label={t('prompter.place')}
        aria-valuetext={left}
        onChange={(e) => {
          jumpToSeconds((Number(e.target.value) / 1000) * all)
        }}
      />
      <span className="tabular-nums" data-testid="left">{left}</span>
    </div>
  )
}
