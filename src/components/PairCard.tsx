// The screen's side of the remote: a code to scan, then "Phone connected".
import { useState } from 'react'
import { Button, UnisimQr } from '@unisim/sdk'
import { remoteUrl } from '../lib/code.ts'
import { pairAgain, stopPairing, usePairing } from '../stores/pairing.ts'
import { useT } from '../i18n'

const appUrl = (): string => window.location.origin + import.meta.env.BASE_URL

export default function PairCard() {
  const t = useT()
  const { code, status } = usePairing()
  const [copied, setCopied] = useState(false)
  if (!code) return null
  const link = remoteUrl(code, appUrl())
  const paired = status === 'paired'

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch { /* the code is there to type */ }
  }

  return (
    <section data-testid="pair-card" data-status={status} className="u-box u-box--key border-slate-200 bg-white px-5 pb-5 pt-7 dark:border-slate-700 dark:bg-slate-900">
      <span className="u-box__key">{t('pair.title')}</span>
      <div className="flex flex-col items-center gap-5 sm:flex-row">
        {status !== 'replaced' && (
          <div className="rounded-md bg-white p-2">
            <UnisimQr
              value={link}
              size={paired ? 72 : 168}
              label={t('pair.qr_label')}
              lightbox={{ title: t('pair.scan_title'), hint: t('pair.scan_hint') }}
              data-testid="pair-qr"
            />
          </div>
        )}
        <div className="min-w-0 flex-1 space-y-3 text-center sm:text-left">
          <p role="status" data-testid="pair-status" className={`text-base font-semibold ${paired ? 'text-green-700 dark:text-green-400' : 'text-slate-900 dark:text-slate-100'}`}>
            {t(`pair.${status}`)}
          </p>
          {status !== 'replaced' && (
            <>
              {!paired && <p className="text-sm text-slate-600 dark:text-slate-300">{t('pair.how', { link: appUrl().replace(/^https?:\/\//, '').replace(/\/$/, '') })}</p>}
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {t('pair.code')}{' '}
                <span data-testid="pair-code" className="ml-1 font-mono text-2xl font-semibold tracking-[0.2em] text-slate-900 dark:text-slate-100">{code}</span>
              </p>
            </>
          )}
          <div className="flex flex-wrap justify-center gap-2 sm:justify-start">
            {status === 'replaced'
              ? <Button size="sm" rank="primary" onClick={pairAgain}>{t('pair.use_here')}</Button>
              : <Button size="sm" onClick={() => void copy()}>{t(copied ? 'pair.copied' : 'pair.copy_link')}</Button>}
            <Button size="sm" rank="quiet" onClick={stopPairing}>{t('pair.disconnect')}</Button>
          </div>
        </div>
      </div>
    </section>
  )
}
