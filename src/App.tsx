import { useCallback, useEffect, useState } from 'react'
import { UniversalAppsNavBar, DEFAULT_UNIVERSAL_APPS_PRODUCTS, UpdateNotice, type AboutAppConfig, type SuiteProduct } from '@unisim/sdk'
import ProductLogo from './components/Header/ProductLogo.tsx'
import FloatWindow from './components/FloatWindow.tsx'
import Prompter from './components/Prompter.tsx'
import Remote from './components/Remote.tsx'
import ScriptsPage from './components/ScriptsPage.tsx'
import TuneRows from './components/TuneRows.tsx'
import { isValidCode, normaliseCode } from './lib/code.ts'
import { openFloat } from './lib/float.ts'
import { leave, openPrompter, usePrompter } from './stores/prompter.ts'
import { resumePairing } from './stores/pairing.ts'
import { resetSettings } from './stores/settings.ts'
import { useThemeStore } from './stores/themeStore.ts'
import credits from './generated/credits.json'
import { useT, type Translator } from './i18n'

const REPO_URL = 'https://github.com/universal-simulation-ltd/Universal_Prompter'
const CONTAINER = 'mx-auto w-full max-w-5xl px-4 sm:px-6'

function aboutIn(t: Translator): AboutAppConfig {
  return {
    repo: REPO_URL,
    proof: `${REPO_URL}/blob/main/PRIVACY.md`,
    subject: t('scripts.title'),
    description: t('app.tagline'),
    version: __APP_VERSION__,
    credits,
    noticesHref: `${REPO_URL}/blob/main/THIRD-PARTY-NOTICES.md`,
  }
}

/** The suite's list, with this app in it even if the SDK in use is older than the app. Goes when the SDK's own list has it. */
function productsWith(desc: string): SuiteProduct[] {
  const known = DEFAULT_UNIVERSAL_APPS_PRODUCTS as SuiteProduct[]
  if (known.some((p) => p.id === 'prompter')) return known
  const mine: SuiteProduct = { id: 'prompter', name: 'Universal Prompter', desc, href: 'https://opensource.unisim.co.uk/prompter', glyph: <ProductLogo />, category: 'everyday-plus' }
  return [...known, mine]
}

/** `?c=CODE&remote=1` is the phone's page. Without a code it asks for one. */
function remoteFromAddress(): { code: string | null } | null {
  const q = new URLSearchParams(window.location.search)
  if (q.get('remote') !== '1') return null
  const code = normaliseCode(q.get('c') ?? '')
  return { code: isValidCode(code) ? code : null }
}

export default function App() {
  const [remote, setRemote] = useState(remoteFromAddress)
  if (remote) {
    return <Remote code={remote.code} onLeave={() => { window.history.replaceState(null, '', window.location.pathname); setRemote(null) }} />
  }
  return <Screen onRemote={() => { window.history.replaceState(null, '', `${window.location.pathname}?remote=1`); setRemote({ code: null }) }} />
}

function Screen({ onRemote }: { onRemote: () => void }) {
  const t = useT()
  const theme = useThemeStore((s) => s.effective)
  const open = usePrompter((s) => s.open)
  const [float, setFloat] = useState<Window | null>(null)
  const [blocked, setBlocked] = useState(false)
  useEffect(resumePairing, [])

  const startFloat = async () => {
    const win = await openFloat(t('prompter.label'))
    setBlocked(!win)
    if (!win) return
    setFloat(win)
    openPrompter('float')
  }
  const closeFloat = useCallback(() => setFloat(null), [])
  // Leave, from the window's own strip, a key or the phone.
  useEffect(() => { if (open !== 'float') setFloat(null) }, [open])

  const onPage = open === 'page'
  useEffect(() => {
    if (!onPage) return
    // The whole document goes full screen, so a sheet over the words still shows.
    // Refused without a click of our own (the phone pressed play) and on iPhone, where filling the page has to do.
    void document.documentElement.requestFullscreen?.().catch(() => {})
    document.documentElement.classList.add('pr-reading')
    // Leaving full screen with the browser's own Esc leaves the prompter too.
    let was = false
    const change = () => {
      if (document.fullscreenElement) was = true
      else if (was && usePrompter.getState().open === 'page') leave()
    }
    document.addEventListener('fullscreenchange', change)
    return () => {
      document.removeEventListener('fullscreenchange', change)
      document.documentElement.classList.remove('pr-reading')
    }
  }, [onPage])

  return (
    <>
      {/* Hidden, not covered, while the words fill the page: the suite's bar floats above everything, and nothing here should be in reach of a key. */}
      <div className={`${onPage ? 'hidden' : 'flex'} min-h-screen flex-col bg-slate-100 dark:bg-slate-950`}>
        <UniversalAppsNavBar
          accountInTune
          personalTitle={(name) => {
            if (!name) return t('app.personal_title_mine')
            const title = t('app.personal_title', { name })
            // Only English says “’s”, and a name ending in s takes the apostrophe alone.
            return /s$/i.test(name.trim()) ? title.replace(`${name}’s`, `${name}’`) : title
          }}
          product="prompter"
          appName="Universal Prompter"
          products={productsWith(t('app.tagline'))}
          theme={theme}
          productLogo={<ProductLogo />}
          productHomeHref={import.meta.env.BASE_URL}
          themeStore={useThemeStore}
          appPreferences={<TuneRows />}
          onResetDefaults={resetSettings}
          about={aboutIn(t)}
          suiteSwitcherIconSrc={`${import.meta.env.BASE_URL}unisim-icon.png`}
          contentClassName={CONTAINER}
        />
        <div className={`${CONTAINER} pt-4 empty:hidden`}><UpdateNotice /></div>
        {blocked && <p role="alert" className={`${CONTAINER} pt-4 text-sm text-red-800 dark:text-red-300`}>{t('float.blocked')}</p>}
        {float && open === 'float' && <FloatWindow win={float} onClose={closeFloat} />}
        <ScriptsPage onFloat={() => void startFloat()} onRemote={onRemote} />
        <Footer />
      </div>
      {onPage && <Prompter win={window} className="pr-page" />}
    </>
  )
}

function Footer() {
  const t = useT()
  return (
    <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className={`${CONTAINER} flex items-center gap-3 py-4 text-xs text-slate-600 dark:text-slate-400`}>
        <span>
          {t.rich('app.footer_with_love', {
            heart: (
              <>
                <span aria-hidden="true" className="text-orange-600">&hearts;</span>
                <span className="sr-only">{t('app.footer_love_sr')}</span>
              </>
            ),
            link: <a href="https://www.unisim.co.uk" target="_blank" rel="noreferrer" className="text-slate-700 underline-offset-2 hover:text-orange-700 hover:underline dark:text-slate-300 dark:hover:text-orange-400">UNISIM.co.uk</a>,
          })}
        </span>
        <a href={REPO_URL} target="_blank" rel="noreferrer" aria-label={t('app.github_aria')} title={t('app.github_title')} className="ml-auto inline-flex shrink-0 items-center gap-1.5 text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white">
          <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden="true">
            <path d="M12 .5C5.65.5.5 5.65.5 12.02c0 5.09 3.29 9.4 7.86 10.92.57.1.78-.25.78-.55 0-.27-.01-1-.02-1.96-3.2.69-3.87-1.54-3.87-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.76 2.7 1.25 3.36.95.1-.74.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.05 0 0 .97-.31 3.18 1.18.92-.26 1.91-.39 2.89-.39.98 0 1.97.13 2.89.39 2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.18 1.82 1.18 3.08 0 4.42-2.69 5.39-5.26 5.68.41.35.77 1.05.77 2.12 0 1.53-.01 2.76-.01 3.14 0 .3.21.66.79.55 4.57-1.52 7.86-5.83 7.86-10.92C23.5 5.65 18.35.5 12 .5z" />
          </svg>
          <span className="hidden sm:inline">GitHub</span>
        </a>
      </div>
    </footer>
  )
}
