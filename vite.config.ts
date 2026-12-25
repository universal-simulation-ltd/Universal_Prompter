import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import pkg from './package.json' with { type: 'json' }

// The phone remote's room is at the app's own address, /rtc/room, in
// production. Here it is passed on to a copy running on this machine, so
// nothing in development touches the live one. ROOM_ORIGIN points it elsewhere.
const room = { '/rtc': { target: process.env.ROOM_ORIGIN ?? 'http://localhost:8799', ws: true, changeOrigin: true } }

export default defineConfig(({ mode }) => {
  const BASE_PATH = mode === 'production' ? '/prompter/' : '/'
  return {
    base: BASE_PATH,
    server: { port: 5217, strictPort: true, proxy: room },
    preview: { port: 5217, strictPort: true, proxy: room },
    define: { __APP_VERSION__: JSON.stringify(pkg.version.split('.').slice(0, 2).join('.')) },
    // One React for the app and @unisim/sdk, or hooks fail with "Invalid hook call".
    resolve: { dedupe: ['react', 'react-dom'] },
    optimizeDeps: { exclude: ['@unisim/sdk'], include: ['qr-code-styling'] },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'unisim-icon.png', 'icon-180.png', 'icon-192.png', 'icon-512.png'],
        manifest: {
          name: 'Universal Prompter',
          short_name: 'Prompter',
          description: 'A teleprompter with your phone as the remote.',
          theme_color: '#0f172a',
          background_color: '#f1f5f9',
          display: 'standalone',
          start_url: BASE_PATH,
          scope: BASE_PATH,
          icons: [
            { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          navigateFallback: `${BASE_PATH}index.html`,
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        },
        devOptions: { enabled: false },
      }),
    ],
  }
})
