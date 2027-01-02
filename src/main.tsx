// Practice mode: must run before anything reads storage.
import '@unisim/sdk/practice-boot'
import React from 'react'
import ReactDOM from 'react-dom/client'
import { UniversalProvider, installBoxStyles, installButtonStyles, installTabStyles } from '@unisim/sdk'
import App from './App.tsx'
import { I18nRoot } from './i18n'
import { usePrompter } from './stores/prompter'
import './index.css'

// Nothing here needs an account (`noAccounts`), the anonymous daily count is off
// (`openCount`), and visits aren't counted, signed in or not.
const universalConfig = {
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL || 'https://rygfxgalojojppxmhddo.supabase.co',
  // The public key every UNI·SIM web app ships. It opens nothing on its own.
  supabaseAnonKey:
    import.meta.env.VITE_SUPABASE_ANON_KEY ||
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJ5Z2Z4Z2Fsb2pvanBweG1oZGRvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg3NTY4MjUsImV4cCI6MjA5NDMzMjgyNX0.hLy_vt9vY_rdPKF3nL32yAuMCD604E3CH5VM7D7CaNE',
  product: 'prompter' as const,
  cookieDomain: import.meta.env.PROD ? '.unisim.co.uk' : undefined,
  noAccounts: true,
  openCount: false,
  // The SDK's free Universal ID card, after two minutes: never over the words, nor on
  // the phone working as the remote, nor in another app's frame.
  guestPrompt: () => usePrompter.getState().open === null && !/[?&](?:remote|panel)=1(?:&|$)/.test(window.location.search),
}

installButtonStyles()
installTabStyles()
installBoxStyles()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <UniversalProvider config={universalConfig}>
      <I18nRoot>
        <App />
      </I18nRoot>
    </UniversalProvider>
  </React.StrictMode>,
)
