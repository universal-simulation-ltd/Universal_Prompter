// This app's rows in Tune this app. They render inside the suite's own panel.
import { useContext, useEffect, useId, useState, type ReactNode } from 'react'
import { MENU, PreferencesThemeContext, RadioGroup, Tick, ValueWheel } from '@unisim/sdk'
import { SizeIcon, WidthIcon } from './icons.tsx'
import { ACTIONS, actionFor, assignKey, keyName, type Action } from '../lib/keys.ts'
import { COLOURS, COLOUR_NAMES, COUNTDOWNS, SIZES, WIDTHS, setSettings, useSettings, type ColourName } from '../stores/settings.ts'
import { useT } from '../i18n'

export default function TuneRows() {
  const t = useT()
  const s = useSettings()
  const [wheel, setWheel] = useState<'size' | 'width' | null>(null)
  const sizeText = (v: number | null) => (v === null ? t('tune.size_auto') : t('tune.size_px', { size: v }))
  return (
    <div className="flex flex-col gap-4 py-1" data-testid="tune-rows">
      {/* The wheels open in the panel itself: a sheet would come up behind it. */}
      <Row label={t('tune.size')} value={sizeText(s.size)} open={wheel === 'size'} onClick={() => setWheel(wheel === 'size' ? null : 'size')} testId="tune-size">
        <ValueWheel<number | null>
          label={t('tune.size')}
          values={[null, ...SIZES]}
          value={s.size}
          format={(v) => (v === null ? t('tune.size_fit') : sizeText(v))}
          icon={(v) => <SizeIcon at={v === null ? 0.5 : SIZES.indexOf(v as (typeof SIZES)[number]) / (SIZES.length - 1)} />}
          onChange={(size) => setSettings({ size })}
        />
      </Row>
      <Row label={t('tune.width')} value={t('tune.percent', { n: s.width })} open={wheel === 'width'} onClick={() => setWheel(wheel === 'width' ? null : 'width')} testId="tune-width">
        <ValueWheel<number>
          label={t('tune.width')}
          values={WIDTHS}
          value={s.width}
          format={(n) => t('tune.percent', { n })}
          icon={(n) => <WidthIcon percent={n} />}
          onChange={(width) => setSettings({ width })}
        />
      </Row>
      <RadioGroup<ColourName>
        label={t('tune.colours')}
        value={s.colours}
        onChange={(colours) => setSettings({ colours })}
        options={COLOUR_NAMES.map((value) => ({
          value,
          label: (
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="rounded px-1 text-xs font-bold ring-1 ring-slate-400" style={{ background: COLOURS[value].ground, color: COLOURS[value].ink }}>Aa</span>
              {t(`tune.${value}`)}
            </span>
          ),
        }))}
      />
      <RadioGroup<string>
        label={t('tune.countdown')}
        value={String(s.countdown)}
        onChange={(v) => setSettings({ countdown: Number(v) })}
        options={COUNTDOWNS.map((n) => ({ value: String(n), label: n ? t.plural('common.seconds', n) : t('common.off') }))}
      />
      <TickRow label={t('tune.mirror_h')} checked={s.mirrorH} onChange={(mirrorH) => setSettings({ mirrorH })} testId="tune-mirror" />
      <TickRow label={t('tune.mirror_v')} checked={s.mirrorV} onChange={(mirrorV) => setSettings({ mirrorV })} testId="tune-flip" />
      <Keys />
    </div>
  )
}

function Row({ label, value, open, onClick, testId, children }: { label: string; value: string; open: boolean; onClick: () => void; testId: string; children: ReactNode }) {
  const p = MENU[useContext(PreferencesThemeContext)]
  return (
    <div style={{ color: p.body }}>
      <button type="button" onClick={onClick} data-testid={testId} aria-expanded={open} className="flex w-full items-center justify-between gap-3 text-left text-[13px]">
        <span>{label}</span>
        <span className="rounded-md border border-slate-400 px-2.5 py-1.5 font-semibold">{value}</span>
      </button>
      {open && <div className="mt-3 min-w-0 overflow-hidden">{children}</div>}
    </div>
  )
}

function TickRow({ label, checked, onChange, testId }: { label: string; checked: boolean; onChange: (v: boolean) => void; testId: string }) {
  const p = MENU[useContext(PreferencesThemeContext)]
  return (
    <label className="flex cursor-pointer items-center gap-3 text-[13px]" style={{ color: p.body }}>
      <Tick checked={checked} onChange={onChange} data-testid={testId} />
      {label}
    </label>
  )
}

/** Press the pedal, see which key it sent, give it a job. */
function Keys() {
  const t = useT()
  const p = MENU[useContext(PreferencesThemeContext)]
  const own = useSettings((s) => s.keys)
  const [listening, setListening] = useState(false)
  const [heard, setHeard] = useState<string | null>(null)
  const id = useId()

  useEffect(() => {
    if (!listening) return
    const onKey = (e: KeyboardEvent) => {
      const name = keyName(e)
      if (!name) return
      if (e.key === 'Tab') return // the way out for somebody using the keyboard
      e.preventDefault()
      e.stopPropagation()
      setHeard(name)
      setListening(false)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [listening])

  const picker = (key: string, label: ReactNode) => (
    <label className="flex items-center justify-between gap-3" htmlFor={`${id}-${key}`}>
      <span>{label}</span>
      <select
        id={`${id}-${key}`}
        data-testid={`job-${key}`}
        value={actionFor(key, own) ?? 'none'}
        onChange={(e) => setSettings({ keys: assignKey(own, key, e.target.value as Action | 'none') })}
        className="max-w-[11rem] rounded-md border border-slate-400 bg-transparent px-2 py-1.5"
        style={{ color: p.body }}
      >
        {(['none', ...ACTIONS] as const).map((a) => <option key={a} value={a} style={{ color: '#0f172a', background: '#fff' }}>{t(a === 'none' ? 'tune.no_job' : `tune.job_${a}`)}</option>)}
      </select>
    </label>
  )
  const changed = Object.keys(own).filter((k) => k !== heard)

  return (
    <div className="space-y-3 text-[13px]" style={{ color: p.body }}>
      <p className="font-semibold">{t('tune.keys')}</p>
      <button
        type="button"
        data-testid="pedal-box"
        aria-pressed={listening}
        onClick={() => setListening((v) => !v)}
        onBlur={() => setListening(false)}
        className={`w-full rounded-lg border-2 border-dashed px-3 py-4 text-center ${listening ? 'border-orange-600 font-semibold' : 'border-slate-400'}`}
      >
        {t('tune.press')}
      </button>
      <div role="status">{heard && picker(heard, t('tune.pressed', { key: heard }))}</div>
      {changed.length > 0 && (
        <div className="space-y-2">
          <p style={{ color: p.faint }}>{t('tune.own_keys')}</p>
          {changed.map((k) => <div key={k}>{picker(k, k)}</div>)}
        </div>
      )}
    </div>
  )
}
