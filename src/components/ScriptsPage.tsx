// The first screen: the box the words go in, the ways to start, and the
// scripts already here.
import { useMemo, useRef, useState } from 'react'
import { Button, Chip, SelectCheckbox, SelectionBar, SwipeGroup, SwipeRow, useMediaQuery, useSelection, useUndo } from '@unisim/sdk'
import Hint from './Hint.tsx'
import PairCard from './PairCard.tsx'
import { BinIcon, CopyIcon, FileIcon, FloatIcon, PhoneIcon, PlayIcon, PlusIcon } from './icons.tsx'
import { backupText, readBackup, type Script } from '../lib/library.ts'
import { parseScript, plainFromMarkdown, scriptTitle, scriptWords } from '../lib/script.ts'
import { Timeline, clock } from '../lib/scroll.ts'
import { canFloat, canStayOnTop } from '../lib/float.ts'
import { openPrompter, usePrompter } from '../stores/prompter.ts'
import { startPairing, usePairing } from '../stores/pairing.ts'
import { addExample, addScripts, deleteScripts, newScript, openScript, restoreScripts, typeScript, useScripts } from '../stores/scripts.ts'
import { useSettings } from '../stores/settings.ts'
import { useT } from '../i18n'

const MAX_FILE = 2_000_000

export default function ScriptsPage({ onFloat, onRemote }: { onFloat: () => void; onRemote: () => void }) {
  const t = useT()
  const { scripts, id, text, failed } = useScripts()
  const wpm = useSettings((s) => s.wpm)
  const floating = usePrompter((s) => s.open === 'float')
  const pairing = usePairing((s) => s.code !== null)
  const [notice, setNotice] = useState<string | null>(null)
  const box = useRef<HTMLTextAreaElement>(null)

  const blocks = useMemo(() => parseScript(text), [text])
  const words = scriptWords(blocks)
  const seconds = useMemo(() => new Timeline(blocks, wpm).total, [blocks, wpm])
  const nothing = blocks.length === 0

  const readFiles = async (files: FileList | null) => {
    setNotice(null)
    const texts: string[] = []
    for (const f of files ?? []) {
      const kind = /\.(txt|md|markdown)$/i.exec(f.name)?.[1].toLowerCase()
      const body = kind && f.size <= MAX_FILE ? await f.text() : '\0'
      if (body.includes('\0')) { setNotice(t('scripts.bad_file')); continue }
      texts.push(kind === 'txt' ? body : plainFromMarkdown(body))
    }
    addScripts(texts)
  }

  const restore = async (files: FileList | null) => {
    if (!files?.[0]) return
    const found = readBackup(await files[0].text())
    if (!found) return setNotice(t('scripts.bad_backup'))
    if (restoreScripts(found)) setNotice(t.plural('scripts.restored', found.length))
  }

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-6 sm:px-6">
      <section>
        <div className="mb-2 flex items-end justify-between gap-3">
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
            <label htmlFor="script">{t('scripts.title')}</label>
          </h1>
          <Button size="sm" icon={<PlusIcon size={16} />} onClick={() => { newScript(); box.current?.focus() }} disabled={!text}>{t('scripts.new')}</Button>
        </div>
        <textarea
          id="script"
          ref={box}
          data-testid="script"
          dir="auto"
          value={text}
          onChange={(e) => typeScript(e.target.value)}
          placeholder={t('scripts.placeholder')}
          spellCheck
          className="block min-h-[42vh] w-full resize-y rounded-xl border border-slate-300 bg-white p-4 text-lg leading-relaxed text-slate-900 placeholder:text-slate-500 focus:border-transparent focus:outline-2 focus:outline-orange-600 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-400"
        />
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600 dark:text-slate-300">
          {nothing
            ? <button type="button" className="-my-1.5 py-1.5 font-medium text-orange-700 underline-offset-2 hover:underline dark:text-orange-400" data-testid="see-example" onClick={() => addExample(t('scripts.example_text'))}>{t('scripts.see_example')}</button>
            : <span data-testid="counts" className="tabular-nums">{t.plural('common.words', words)} · {t('scripts.running_time', { time: clock(seconds) })}</span>}
          <Hint id="pause" className="sm:ml-auto">{t('scripts.pause_tip')}</Hint>
        </div>
        {failed && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-red-950 dark:text-red-200">{t('scripts.save_failed')}</p>}
      </section>

      <div className="flex flex-wrap items-center gap-2">
        <Button rank="primary" icon={<PlayIcon size={18} />} disabled={nothing || floating} onClick={() => openPrompter('page')} data-testid="start">{t('scripts.start')}</Button>
        {!pairing && <Button icon={<PhoneIcon size={18} />} onClick={() => startPairing()} data-testid="use-phone">{t('scripts.use_phone')}</Button>}
        {canFloat() && (
          <Button icon={<FloatIcon size={18} />} disabled={nothing || floating} onClick={onFloat} data-testid="float">
            {t(canStayOnTop() ? 'scripts.float' : 'scripts.small_window')}
          </Button>
        )}
      </div>

      <PairCard />

      <section>
        {scripts.length === 0
          ? <p className="text-sm text-slate-600 dark:text-slate-300">{t('scripts.empty')}</p>
          : <ScriptList scripts={scripts} current={id} wpm={wpm} language={t.lang} />}
        <div className="mt-4 flex flex-wrap gap-2">
          <FileButton label={t('scripts.open_file')} accept=".txt,.md,.markdown,text/plain,text/markdown" multiple onFiles={readFiles} testId="open-file" />
          <Button size="sm" rank="quiet" disabled={scripts.every((s) => s.example)} onClick={() => backUp(scripts)}>{t('scripts.backup')}</Button>
          <FileButton label={t('scripts.restore')} accept=".json,application/json" onFiles={restore} testId="restore" />
          <Button size="sm" rank="quiet" onClick={onRemote} data-testid="control-other">{t('scripts.control_other')}</Button>
        </div>
        {notice && <p role="status" className="mt-3 text-sm text-slate-700 dark:text-slate-200">{notice}</p>}
      </section>

      <p className="text-sm text-slate-600 dark:text-slate-300">{t('scripts.privacy')}</p>
    </main>
  )
}

function FileButton({ label, accept, multiple, onFiles, testId }: { label: string; accept: string; multiple?: boolean; onFiles: (f: FileList | null) => Promise<void>; testId: string }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <>
      <Button size="sm" rank="quiet" icon={<FileIcon size={16} />} onClick={() => input.current?.click()}>{label}</Button>
      <input
        ref={input}
        type="file"
        hidden
        accept={accept}
        multiple={multiple}
        data-testid={testId}
        onChange={(e) => {
          const el = e.currentTarget
          // Emptied afterwards, so the same file can be chosen twice.
          void onFiles(el.files).finally(() => { el.value = '' })
        }}
      />
    </>
  )
}

function backUp(scripts: readonly Script[]): void {
  const url = URL.createObjectURL(new Blob([backupText(scripts)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `prompter-scripts-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

function ScriptList({ scripts, current, wpm, language }: { scripts: Script[]; current: string; wpm: number; language: string }) {
  const t = useT()
  const touch = useMediaQuery('(pointer: coarse)')
  const sel = useSelection(scripts.map((s) => s.id))
  const undo = useUndo<Script[]>((gone) => { restoreScripts(gone) })
  const remove = (ids: string[]) => undo.deleted(deleteScripts(ids))
  const copy = (s: Script) => addScripts([s.text])

  return (
    <>
      <div className="mb-1 flex items-center gap-4">
        <h2 className={`shrink-0 text-base font-semibold text-slate-900 dark:text-slate-100 ${sel.some ? 'max-sm:hidden' : ''}`}>{t('scripts.list')}</h2>
        <SelectionBar
          sel={sel}
          noun={{ one: t('scripts.noun_one'), other: t('scripts.noun_other') }}
          language={language}
          onDelete={remove}
        />
      </div>
      <SwipeGroup>
        <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white dark:divide-slate-700 dark:border-slate-700 dark:bg-slate-900">
          {scripts.map((s) => {
            const title = scriptTitle(s.text) || t('scripts.untitled')
            const blocks = parseScript(s.text)
            return (
              <li key={s.id} className={s.example ? 'outline-1 -outline-offset-1 outline-dashed outline-orange-500' : undefined}>
                <SwipeRow
                  disabled={!touch || sel.some}
                  left={{ text: t('scripts.duplicate'), label: t('scripts.duplicate_named', { title }), icon: <CopyIcon size={18} />, tone: 'neutral', onAction: () => copy(s) }}
                  right={{ text: t('scripts.delete'), label: t('scripts.delete_named', { title }), icon: <BinIcon size={18} />, tone: 'danger', onAction: () => remove([s.id]) }}
                  frontClassName="bg-white dark:bg-slate-900"
                >
                  <div className="flex items-center gap-3 px-3">
                    <SelectCheckbox checked={sel.has(s.id)} onChange={() => sel.toggle(s.id)} label={t('scripts.select', { title })} />
                    <button
                      type="button"
                      data-testid="script-row"
                      aria-current={s.id === current || undefined}
                      onClick={() => { openScript(s.id); window.scrollTo({ top: 0, behavior: 'smooth' }) }}
                      className="min-w-0 flex-1 py-3 text-left"
                    >
                      <span className="flex items-center gap-2">
                        <span dir="auto" className={`truncate ${s.id === current ? 'font-semibold text-orange-700 dark:text-orange-400' : 'font-medium text-slate-900 dark:text-slate-100'}`}>{title}</span>
                        {s.example && <Chip size="sm">{t('scripts.example')}</Chip>}
                      </span>
                      <span className="block text-sm tabular-nums text-slate-600 dark:text-slate-400">
                        {t.plural('common.words', scriptWords(blocks))} · {clock(new Timeline(blocks, wpm).total)}
                      </span>
                    </button>
                    {!touch && (
                      <button type="button" onClick={() => copy(s)} aria-label={t('scripts.duplicate_named', { title })} title={t('scripts.duplicate')} className="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white">
                        <CopyIcon size={18} />
                      </button>
                    )}
                  </div>
                </SwipeRow>
              </li>
            )
          })}
        </ul>
      </SwipeGroup>
      {undo.item && (
        <div role="status" className="fixed inset-x-0 bottom-6 z-40 mx-auto flex w-fit items-center gap-4 rounded-xl bg-slate-900 px-4 py-2.5 text-sm text-white shadow-lg dark:bg-slate-100 dark:text-slate-900">
          {undo.item.length === 1 ? t('scripts.deleted') : t.plural('scripts.deleted_many', undo.item.length)}
          <button type="button" className="font-semibold text-orange-300 dark:text-orange-800" onClick={() => void undo.undo()}>{t('scripts.undo')}</button>
        </div>
      )}
    </>
  )
}

