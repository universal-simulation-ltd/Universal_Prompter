// `?panel=1`: the prompter and nothing around it, for another app on the same
// address to show in a frame (Universal Recorder, over the camera). The scripts
// are the same ones, read from and kept in this browser, so the app showing the
// frame is never given a word of them.
import { Button } from '@unisim/sdk'
import Prompter from './Prompter.tsx'
import { PlayIcon, PlusIcon } from './icons.tsx'
import { scriptTitle } from '../lib/script.ts'
import { openPrompter, usePrompter } from '../stores/prompter.ts'
import { newScript, openScript, typeScript, useScripts } from '../stores/scripts.ts'
import { useT } from '../i18n'

export default function Panel() {
  const t = useT()
  const { scripts, id, text, failed } = useScripts()
  const open = usePrompter((s) => s.open)
  const nothing = usePrompter((s) => s.mode === 'empty')
  if (open) return <Prompter win={window} className="pr-page" />

  const listed = scripts.some((s) => s.id === id)
  return (
    <main className="flex h-dvh flex-col gap-2 bg-white p-3 dark:bg-slate-900">
      <div className="flex items-center gap-2">
        {scripts.length > 0 && (
          <select
            aria-label={t('scripts.list')}
            data-testid="panel-pick"
            value={listed ? id : ''}
            onChange={(e) => openScript(e.target.value)}
            className="min-w-0 flex-1 truncate rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
          >
            {!listed && <option value="" disabled>{scriptTitle(text) || t('scripts.untitled')}</option>}
            {scripts.map((s) => <option key={s.id} value={s.id}>{scriptTitle(s.text) || t('scripts.untitled')}</option>)}
          </select>
        )}
        <Button size="sm" icon={<PlusIcon size={16} />} onClick={newScript} disabled={!text}>{t('scripts.new')}</Button>
        <Button size="sm" rank="primary" className="ml-auto" icon={<PlayIcon size={16} />} disabled={nothing} onClick={() => openPrompter('page')} data-testid="start">{t('scripts.start')}</Button>
      </div>
      <textarea
        aria-label={t('scripts.title')}
        data-testid="script"
        dir="auto"
        value={text}
        onChange={(e) => typeScript(e.target.value)}
        placeholder={t('scripts.placeholder')}
        spellCheck
        className="min-h-0 w-full flex-1 resize-none rounded-lg border border-slate-300 bg-white p-3 text-base text-slate-900 placeholder:text-slate-500 focus:border-transparent focus:outline-2 focus:outline-orange-600 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-400"
      />
      {failed && <p role="alert" className="text-sm text-red-800 dark:text-red-300">{t('scripts.save_failed')}</p>}
    </main>
  )
}
