// The phone. Everything a thumb needs is in the bottom half; above it, how the
// reading is going and whether the two are still talking.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Button, WheelSheet } from '@unisim/sdk'
import Hint from './Hint.tsx'
import ProductLogo from './Header/ProductLogo.tsx'
import { BackIcon, BlankIcon, DialIcon, ForwardIcon, MirrorIcon, PauseIcon, PlayIcon, RestartIcon } from './icons.tsx'
import { useAwake } from '../lib/awake.ts'
import { isValidCode, normaliseCode, remoteUrl } from '../lib/code.ts'
import { decodeState, encodeCommand, type Command, type RemoteState } from '../lib/protocol.ts'
import { RoomLink, roomUrl, type LinkStatus } from '../lib/room.ts'
import { MAX_WPM, MIN_WPM, clock } from '../lib/scroll.ts'
import { roomOrigin } from '../stores/pairing.ts'
import { SPEEDS } from '../stores/settings.ts'
import { useT } from '../i18n'

/** Waiting this long means the other screen isn't there, not that it is slow. */
const LONG_WAIT_MS = 12_000

export default function Remote({ code, onLeave }: { code: string | null; onLeave: () => void }) {
  const [joined, setJoined] = useState(code)
  const join = (c: string) => {
    window.history.replaceState(null, '', remoteUrl(c, window.location.origin + window.location.pathname))
    setJoined(c)
  }
  const forget = () => {
    window.history.replaceState(null, '', `${window.location.pathname}?remote=1`)
    setJoined(null)
  }
  return (
    <div className="flex min-h-[100dvh] flex-col bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100" data-testid="remote">
      {joined ? <Controls key={joined} code={joined} onForget={forget} /> : <EnterCode onJoin={join} onLeave={onLeave} />}
    </div>
  )
}

function EnterCode({ onJoin, onLeave }: { onJoin: (code: string) => void; onLeave: () => void }) {
  const t = useT()
  const [typed, setTyped] = useState('')
  const code = normaliseCode(typed)
  return (
    <form
      className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-5 p-6"
      onSubmit={(e) => { e.preventDefault(); if (isValidCode(code)) onJoin(code) }}
    >
      <label className="text-xl font-semibold" htmlFor="code">{t('remote.enter')}</label>
      <input
        id="code"
        data-testid="code-input"
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        autoFocus
        autoCapitalize="characters"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-center font-mono !text-3xl uppercase tracking-[0.25em] focus:outline-2 focus:outline-orange-600 dark:border-slate-600 dark:bg-slate-900"
      />
      <Button type="submit" rank="primary" disabled={!isValidCode(code)}>{t('remote.connect')}</Button>
      <Button rank="quiet" onClick={onLeave}>{t('remote.own_script')}</Button>
    </form>
  )
}

/** The place now: what the screen last said, plus the time since, while it plays. */
function placeNow(s: RemoteState, heard: number): number {
  return s.mode === 'playing' ? Math.min(s.total, s.at + (performance.now() - heard) / 1000) : s.at
}

function Controls({ code, onForget }: { code: string; onForget: () => void }) {
  const t = useT()
  const [status, setStatus] = useState<LinkStatus>('connecting')
  const [state, setState] = useState<{ s: RemoteState; heard: number } | null>(null)
  const [picking, setPicking] = useState(false)
  const [wpm, setWpm] = useState<number | null>(null)
  const [longWait, setLongWait] = useState(false)
  const link = useRef<RoomLink | null>(null)
  const maySleep = useAwake(true, document)

  useEffect(() => {
    const l = new RoomLink({
      url: roomUrl(code, 'remote', roomOrigin()),
      onStatus: setStatus,
      onMessage: (raw) => {
        const s = decodeState(raw)
        if (s) setState({ s, heard: performance.now() })
      },
    })
    link.current = l
    l.start()
    return () => l.stop()
  }, [code])

  useEffect(() => {
    setLongWait(false)
    if (status !== 'waiting') return
    const id = setTimeout(() => setLongWait(true), LONG_WAIT_MS)
    return () => clearTimeout(id)
  }, [status])

  const send = useCallback((c: Command) => {
    if (link.current?.send(encodeCommand(c))) navigator.vibrate?.(10)
  }, [])

  // The wheel ticks through many speeds on the way to one.
  const speedTimer = useRef<ReturnType<typeof setTimeout>>()
  const changeSpeed = (v: number) => {
    setWpm(v)
    clearTimeout(speedTimer.current)
    speedTimer.current = setTimeout(() => { send({ c: 'speed', wpm: v }); setTimeout(() => setWpm(null), 600) }, 120)
  }

  const paired = status === 'paired'
  const s = state?.s ?? null
  const usable = paired && s !== null
  const canPlay = usable && s.mode !== 'empty'
  const busy = s?.mode === 'playing' || s?.mode === 'countdown'
  const speed = wpm ?? s?.wpm ?? 140

  return (
    <>
      <header className="flex items-center gap-2 p-4 pt-[calc(1rem+env(safe-area-inset-top))]">
        <ProductLogo />
        <span className="font-semibold">{t('remote.title')}</span>
        <span role="status" data-testid="remote-status" data-status={status} className={`ml-auto flex items-center gap-2 text-sm font-medium ${paired ? 'text-green-700 dark:text-green-400' : 'text-slate-700 dark:text-slate-300'}`}>
          <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${paired ? 'bg-green-600' : status === 'lost' || status === 'replaced' ? 'bg-red-600' : 'animate-pulse bg-amber-500'}`} />
          {t(status === 'paired' ? 'remote.connected' : status === 'lost' ? 'remote.lost' : status === 'replaced' ? 'remote.replaced' : `remote.${status}`)}
        </span>
      </header>

      <div className="flex flex-1 flex-col justify-center gap-4 px-5 py-4 text-center">
        {status === 'lost' && <Help text={t('remote.lost_help')}><Button rank="primary" onClick={() => link.current?.again()}>{t('remote.try_again')}</Button><Button rank="quiet" onClick={onForget}>{t('remote.other_code')}</Button></Help>}
        {status === 'replaced' && <Help><Button rank="primary" onClick={() => link.current?.again()}>{t('remote.use_this')}</Button></Help>}
        {status === 'waiting' && longWait && <Help text={t('remote.waiting_long')}><Button rank="quiet" onClick={onForget}>{t('remote.other_code')}</Button></Help>}
        {usable && s.mode === 'empty' && <p className="text-lg">{t('remote.empty')}</p>}
        {usable && s.mode !== 'empty' && <Place state={s} heard={state!.heard} />}
        {maySleep && paired && <Hint id="awake" className="text-sm text-slate-600 dark:text-slate-400">{t('prompter.no_awake')}</Hint>}
      </div>

      {/* The bottom half, in reach of a thumb. */}
      <div className="flex min-h-[50dvh] flex-col justify-end gap-3 px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]" data-testid="remote-controls">
        <button
          type="button"
          data-testid="remote-play"
          disabled={!canPlay}
          onClick={() => send({ c: 'toggle' })}
          aria-label={t(busy ? 'prompter.pause' : 'prompter.play')}
          className="flex min-h-[8.5rem] flex-1 touch-manipulation select-none items-center justify-center rounded-3xl bg-orange-700 text-white shadow-md transition active:scale-[0.98] active:bg-orange-800 disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none dark:disabled:bg-slate-800 dark:disabled:text-slate-500"
        >
          {busy ? <PauseIcon size={72} /> : <PlayIcon size={72} />}
        </button>
        <div className="grid grid-cols-2 gap-3">
          <Pad label={t('prompter.back')} disabled={!canPlay} onClick={() => send({ c: 'back' })} testId="remote-back"><BackIcon size={28} /></Pad>
          <Pad label={t('prompter.forward')} disabled={!canPlay} onClick={() => send({ c: 'forward' })} testId="remote-forward"><ForwardIcon size={28} /></Pad>
        </div>
        <div className="grid grid-cols-4 gap-3">
          <Pad label={t('prompter.restart')} disabled={!canPlay} onClick={() => send({ c: 'restart' })} testId="remote-restart"><RestartIcon size={24} /></Pad>
          <Pad label={t('prompter.speed')} text={String(speed)} disabled={!usable} onClick={() => setPicking(true)} testId="remote-speed"><DialIcon at={(speed - MIN_WPM) / (MAX_WPM - MIN_WPM)} size={26} /></Pad>
          <Pad label={t('prompter.blank')} disabled={!usable} pressed={s?.blank} onClick={() => send({ c: 'blank' })} testId="remote-blank"><BlankIcon size={24} /></Pad>
          <Pad label={t('prompter.mirror')} disabled={!usable} pressed={s?.mirror} onClick={() => send({ c: 'mirror' })} testId="remote-mirror"><MirrorIcon size={24} /></Pad>
        </div>
      </div>

      {picking && (
        <WheelSheet
          title={t('prompter.speed')}
          label={t('prompter.speed')}
          values={SPEEDS}
          value={speed}
          same={(a, b) => Math.abs(a - b) < 2.5}
          format={String}
          icon={(v) => <DialIcon at={(v - MIN_WPM) / (MAX_WPM - MIN_WPM)} />}
          onChange={changeSpeed}
          onClose={() => setPicking(false)}
        />
      )}
    </>
  )
}

function Help({ text, children }: { text?: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-sm space-y-4" data-testid="remote-help">
      {text && <p className="text-base">{text}</p>}
      <div className="flex flex-col items-center gap-2">{children}</div>
    </div>
  )
}

function Place({ state, heard }: { state: RemoteState; heard: number }) {
  const t = useT()
  const [, again] = useState(0)
  useEffect(() => {
    if (state.mode !== 'playing') return
    const id = setInterval(() => again((n) => n + 1), 250)
    return () => clearInterval(id)
  }, [state.mode])
  const at = placeNow(state, heard)
  return (
    <div className="space-y-3">
      <p data-testid="remote-left" className="text-3xl font-semibold tabular-nums">
        {state.mode === 'countdown' ? t('remote.starting') : t('prompter.left', { time: clock(state.total - at) })}
      </p>
      <div role="progressbar" aria-label={t('prompter.place')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={state.total ? Math.round((at / state.total) * 100) : 0} className="h-2.5 overflow-hidden rounded-full bg-slate-300 dark:bg-slate-800">
        <div className="h-full origin-left bg-orange-600" style={{ transform: `scaleX(${state.total ? at / state.total : 0})` }} />
      </div>
    </div>
  )
}

function Pad({ label, text, onClick, children, disabled, pressed, testId }: { label: string; text?: string; onClick: () => void; children: ReactNode; disabled?: boolean; pressed?: boolean; testId: string }) {
  return (
    <button
      type="button"
      data-testid={testId}
      disabled={disabled}
      aria-pressed={pressed}
      aria-label={text ? `${label}: ${text}` : label}
      onClick={onClick}
      className="flex min-h-[4.5rem] touch-manipulation select-none flex-col items-center justify-center gap-1 rounded-2xl border border-slate-300 bg-white px-1 py-2 text-slate-900 transition active:scale-[0.97] active:bg-slate-200 disabled:opacity-40 aria-pressed:border-orange-600 aria-pressed:bg-orange-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:active:bg-slate-800 dark:aria-pressed:border-orange-500 dark:aria-pressed:bg-orange-950"
    >
      {children}
      <span className="max-w-full text-center text-xs font-medium leading-tight [overflow-wrap:anywhere]">{text ? `${label} ${text}` : label}</span>
    </button>
  )
}
