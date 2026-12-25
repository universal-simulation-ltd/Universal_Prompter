import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { LONG, isPlaying, offset, withSettings, write } from './helpers.ts'

const ROOM = process.env.ROOM_ORIGIN ?? 'http://localhost:8799'
const CANARY = 'Zanzibarquartz'

test.beforeAll(async () => {
  const up = await fetch(ROOM).then(() => true, () => false)
  test.skip(!up, `no pairing room at ${ROOM}`)
})

/** Stands between a page and the room, to break the line the way a network does. */
async function wire(page: Page) {
  const line = { opened: 0, cut: () => {}, drop: () => {} }
  await page.routeWebSocket(/\/rtc\/room/, (ws) => {
    line.opened++
    let dead = false
    const server = ws.connectToServer()
    ws.onMessage((m) => { if (!dead) server.send(m) })
    server.onMessage((m) => { if (!dead) ws.send(m) })
    line.cut = () => { dead = true }
    line.drop = () => { void ws.close({ code: 4999 }) }
  })
  return line
}

const phoneIn = async (context: BrowserContext, code: string, ready?: (phone: Page) => Promise<unknown>): Promise<Page> => {
  const phone = await context.newPage()
  await ready?.(phone)
  await phone.setViewportSize({ width: 375, height: 812 })
  await phone.goto(`?c=${code}&remote=1`)
  await expect(phone.getByTestId('remote-status')).toHaveText('Connected')
  return phone
}

async function pair(page: Page, context: BrowserContext, text = LONG, ready?: (phone: Page) => Promise<unknown>): Promise<{ phone: Page; code: string }> {
  await withSettings(page, { countdown: 0 })
  await write(page, text)
  await page.getByTestId('use-phone').click()
  const code = (await page.getByTestId('pair-code').textContent())!
  const phone = await phoneIn(context, code, ready)
  await expect(page.getByTestId('pair-status')).toHaveText('Phone connected')
  return { phone, code }
}

test('the phone starts, stops, moves and speeds up the words', async ({ page, context }) => {
  const { phone } = await pair(page, context)
  await phone.getByTestId('remote-play').click()
  await expect(page.getByTestId('stage')).toBeVisible()
  expect(await isPlaying(page)).toBe(true)
  await phone.getByTestId('remote-play').click()
  await expect(phone.getByTestId('remote-play')).toHaveAccessibleName('Play')
  expect(await isPlaying(page)).toBe(false)
  const a = await offset(page)
  await phone.getByTestId('remote-forward').click()
  await expect.poll(() => offset(page)).toBeGreaterThan(a)
  await phone.getByTestId('remote-mirror').click()
  await expect(page.getByTestId('flip')).toHaveCSS('transform', 'matrix(-1, 0, 0, 1, 0, 0)')
  await expect(phone.getByTestId('remote-mirror')).toHaveAttribute('aria-pressed', 'true')
  await phone.getByTestId('remote-speed').click()
  await phone.getByRole('dialog').getByText('150', { exact: true }).click()
  await expect(page.getByTestId('speed')).toContainText('150')
  // And what the computer does shows on the phone.
  await phone.keyboard.press('Escape')
  await page.keyboard.press('+')
  await expect(phone.getByTestId('remote-speed')).toContainText('155')
})

test('the phone counts down the same time as the screen', async ({ page, context }) => {
  const { phone } = await pair(page, context)
  await phone.getByTestId('remote-play').click()
  await page.waitForTimeout(3000)
  const seconds = (s: string | null) => s!.match(/(\d+):(\d+)/)!.slice(1).reduce((n, v) => n * 60 + Number(v), 0)
  const [there, here] = await Promise.all([phone.getByTestId('remote-left').textContent(), page.getByTestId('left').textContent()])
  expect(Math.abs(seconds(there) - seconds(here))).toBeLessThanOrEqual(1)
})

test('a dropped phone comes back by itself, and the words never stop', async ({ page, context }) => {
  let line!: Awaited<ReturnType<typeof wire>>
  const { phone } = await pair(page, context, LONG, async (p) => { line = await wire(p) })
  await phone.getByTestId('remote-play').click()
  await expect(phone.getByTestId('remote-play')).toHaveAccessibleName('Pause')
  line.drop()
  await expect.poll(() => line.opened).toBe(2)
  expect(await isPlaying(page)).toBe(true)
  await expect(phone.getByTestId('remote-status')).toHaveText('Connected')
  await phone.getByTestId('remote-play').click()
  await expect(phone.getByTestId('remote-play')).toHaveAccessibleName('Play')
  expect(await isPlaying(page)).toBe(false)
})

test('a connection that died without a word is found out, and its old place taken back', async ({ page, context }) => {
  let line!: Awaited<ReturnType<typeof wire>>
  const { phone } = await pair(page, context, LONG, async (p) => { line = await wire(p) })
  await phone.waitForTimeout(500)
  // One press is answered, so the phone knows this room answers pings.
  await phone.getByTestId('remote-play').click()
  await expect(phone.getByTestId('remote-play')).toHaveAccessibleName('Pause')
  line.cut()
  await phone.getByTestId('remote-play').click()
  await expect(phone.getByTestId('remote-status')).not.toHaveText('Connected', { timeout: 9000 })
  await expect(phone.getByTestId('remote-status')).toHaveText('Connected')
  expect(line.opened).toBe(2)
  await phone.getByTestId('remote-play').click()
  await expect(phone.getByTestId('remote-play')).toHaveAccessibleName('Play')
  expect(await isPlaying(page)).toBe(false)
})

test('either end can be reloaded', async ({ page, context }) => {
  const { phone, code } = await pair(page, context)
  await phone.reload()
  await expect(phone.getByTestId('remote-status')).toHaveText('Connected')
  await page.reload()
  await expect(page.getByTestId('pair-code')).toHaveText(code)
  await expect(phone.getByTestId('remote-status')).toHaveText('Connected', { timeout: 15_000 })
  await phone.getByTestId('remote-play').click()
  await expect(page.getByTestId('stage')).toBeVisible()
})

test('a second phone takes over, and the first can take it back', async ({ page, context }) => {
  const { phone, code } = await pair(page, context)
  const second = await phoneIn(context, code)
  await expect(phone.getByTestId('remote-status')).toHaveText('Another device is the remote now.')
  await second.getByTestId('remote-play').click()
  await expect(page.getByTestId('stage')).toBeVisible()
  await phone.getByRole('button', { name: 'Use this one' }).click()
  await expect(phone.getByTestId('remote-status')).toHaveText('Connected')
  await expect(second.getByTestId('remote-status')).toHaveText('Another device is the remote now.')
})

test('a typed code works, and a wrong one says what to do', async ({ page, context, browserName }) => {
  const { code } = await pair(page, context)
  const other = await context.newPage()
  await other.goto('?remote=1')
  await expect(other.getByRole('button', { name: 'Connect' })).toBeDisabled()
  await other.getByTestId('code-input').fill(code.toLowerCase())
  await other.getByRole('button', { name: 'Connect' }).click()
  await expect(other.getByTestId('remote-status')).toHaveText('Connected')
  // A code of its own for each browser: run side by side, they share the room.
  await other.goto(`?c=ZZZZZ${{ chromium: 2, webkit: 3, firefox: 4 }[browserName]}&remote=1`)
  await expect(other.getByTestId('remote-help')).toContainText('Open Universal Prompter on the other screen', { timeout: 20_000 })
})

test('no word of the script goes near the network', async ({ page, context }) => {
  const seen: string[] = []
  const listen = (p: Page) => {
    p.on('websocket', (ws) => {
      seen.push(ws.url())
      ws.on('framesent', (f) => seen.push(String(f.payload)))
      ws.on('framereceived', (f) => seen.push(String(f.payload)))
    })
    p.on('request', (r) => seen.push(`${r.url()} ${JSON.stringify(r.headers())} ${r.postData() ?? ''}`))
  }
  listen(page)
  context.on('page', listen)
  const { phone } = await pair(page, context, `${CANARY} is the word to look for.\n\n${LONG}`)
  await phone.getByTestId('remote-play').click()
  await page.waitForTimeout(500)
  await phone.getByTestId('remote-forward').click()
  await phone.getByTestId('remote-play').click()
  await page.waitForTimeout(500)
  const frames = seen.filter((s) => s.startsWith('{'))
  expect(frames.length).toBeGreaterThan(4)
  expect(seen.filter((s) => s.includes(CANARY) || s.includes('Paragraph '))).toEqual([])
  console.log([...new Set(frames)].join('\n'))
  console.log([...new Set(seen.filter((s) => /^(http|ws)/.test(s)).map((s) => new URL(s.split(' ')[0])).map((u) => u.origin + (u.hostname === 'localhost' ? '' : u.pathname)))].join('\n'))
})
