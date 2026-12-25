// The prompter in a window of its own. React draws into it from here, so the
// words, the keys and the remote are the same ones as on the page.
import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@unisim/sdk'
import Hint from './Hint.tsx'
import Prompter from './Prompter.tsx'
import { canStayOnTop } from '../lib/float.ts'
import { leave } from '../stores/prompter.ts'
import { usePrompterKeys } from '../stores/usePrompterKeys.ts'
import { useT } from '../i18n'

export default function FloatWindow({ win, onClose }: { win: Window; onClose: () => void }) {
  const t = useT()
  // Leaving the prompter, closing the window and closing this page all end in the same place.
  useEffect(() => {
    const closed = () => { leave(); onClose() }
    const shut = () => win.close()
    win.addEventListener('pagehide', closed)
    window.addEventListener('pagehide', shut)
    return () => {
      win.removeEventListener('pagehide', closed)
      window.removeEventListener('pagehide', shut)
      win.close()
    }
  }, [win, onClose])
  // A pedal types into whichever window was clicked last, so this page listens too.
  usePrompterKeys(window, false)

  return (
    <>
      <div data-testid="float-note" className="mx-auto mt-6 w-full max-w-5xl px-4 sm:px-6">
        <div className="space-y-2 rounded-xl border border-orange-300 bg-orange-50 p-4 text-sm text-slate-800 dark:border-orange-800 dark:bg-slate-900 dark:text-slate-200">
          <p className="font-semibold">{t('float.open')}</p>
          <Hint id="float" className="w-full">
            <p>{t('float.drag')} {!canStayOnTop() && t('float.not_on_top')}</p>
            <p className="mt-2">{t('float.sharing')}</p>
          </Hint>
          <Button size="sm" onClick={leave}>{t('float.close')}</Button>
        </div>
      </div>
      {createPortal(<Prompter win={win} float className="pr-fill" />, win.document.body)}
    </>
  )
}
