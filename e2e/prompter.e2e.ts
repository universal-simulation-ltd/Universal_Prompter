import { expect, test } from '@playwright/test'
import { LONG, TEXT, begin, isPlaying, offset, withSettings, write } from './helpers.ts'

test('scripts are kept, listed, deleted and undone', async ({ page }) => {
  await page.goto('')
  await page.getByTestId('see-example').click()
  await expect(page.getByTestId('script-row')).toContainText('Example')
  await page.getByRole('button', { name: 'New script' }).click()
  await page.getByTestId('script').fill(TEXT)
  // The first real one takes the example's place.
  await expect(page.getByTestId('script-row')).toHaveCount(1)
  await expect(page.getByTestId('script-row')).toContainText('The first line of the talk.')
  await page.reload()
  await expect(page.getByTestId('script')).toHaveValue(TEXT)
  await page.getByRole('button', { name: 'New script' }).click()
  await page.getByTestId('script').fill('Another')
  await expect(page.getByTestId('script-row')).toHaveCount(2)
  page.on('dialog', (d) => void d.accept())
  await page.getByRole('checkbox', { name: 'Select Another' }).check({ force: true })
  await page.getByRole('button', { name: /^Delete/ }).first().click()
  await expect(page.getByTestId('script-row')).toHaveCount(1)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(page.getByTestId('script-row')).toHaveCount(2)
})

test('typing then closing at once loses nothing', async ({ page, context }) => {
  await write(page, 'Typed just before the tab closed')
  await page.close({ runBeforeUnload: true })
  const again = await context.newPage()
  await again.goto('')
  await expect(again.getByTestId('script')).toHaveValue('Typed just before the tab closed')
})

test('a text file, a markdown file, a wrong file, and a backup there and back', async ({ page }) => {
  await page.goto('')
  await page.getByTestId('open-file').setInputFiles([
    { name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('Plain * text') },
    { name: 'b.md', mimeType: 'text/markdown', buffer: Buffer.from('# Title\n\nSome **bold** words') },
  ])
  await expect(page.getByTestId('script')).toHaveValue('Title\n\nSome bold words')
  await expect(page.getByTestId('script-row')).toHaveCount(2)
  await page.getByTestId('open-file').setInputFiles({ name: 'c.docx', mimeType: 'application/zip', buffer: Buffer.from('PK\0\0') })
  await expect(page.getByText('That file couldn’t be read.')).toBeVisible()
  const saving = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Back up scripts' }).click()
  const file = await (await saving).path()
  await page.evaluate(() => localStorage.removeItem('universal-prompter:scripts:v1'))
  await page.reload()
  await expect(page.getByTestId('script-row')).toHaveCount(0)
  await page.getByTestId('restore').setInputFiles(file)
  await expect(page.getByText('2 scripts restored')).toBeVisible()
  await expect(page.getByTestId('script-row')).toHaveCount(2)
})

test('counts down, plays at the set speed, and ends', async ({ page }) => {
  await withSettings(page, { wpm: 300 })
  await write(page, 'one two three four five six seven eight nine ten') // two seconds
  await begin(page)
  await expect(page.getByTestId('countdown')).toHaveText('3')
  await expect(page.getByTestId('countdown')).toBeHidden({ timeout: 5000 })
  await expect(page.getByText('The end')).toBeVisible({ timeout: 4000 })
})

test('the keys: play, pause, back, jump, speed, blank, mirror, F5 and leave', async ({ page }) => {
  await withSettings(page, { countdown: 0 })
  await write(page, LONG)
  let loads = 0
  page.on('load', () => loads++)
  await begin(page)
  expect(await isPlaying(page)).toBe(true)
  await page.keyboard.press('Space')
  expect(await isPlaying(page)).toBe(false)
  // F5 is a presentation clicker's start button. It must not reload the page.
  await page.keyboard.press('F5')
  expect(await isPlaying(page)).toBe(true)
  await page.keyboard.press('PageDown')
  expect(await isPlaying(page)).toBe(false)
  expect(loads).toBe(0)
  await page.keyboard.press('End')
  const end = await offset(page)
  await page.keyboard.press('ArrowUp')
  await expect.poll(() => offset(page)).toBeLessThan(end)
  await page.keyboard.press('Home')
  await expect.poll(async () => Math.round(await offset(page) + 800 * 0.24)).toBe(0)
  await page.keyboard.press('+')
  await expect(page.getByTestId('speed')).toContainText('145')
  await page.keyboard.press('b')
  await expect(page.getByTestId('layer')).toBeHidden()
  await page.keyboard.press('b')
  await expect(page.getByTestId('layer')).toBeVisible()
  await page.keyboard.press('m')
  await expect(page.getByTestId('flip')).toHaveCSS('transform', 'matrix(-1, 0, 0, 1, 0, 0)')
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('script')).toBeVisible()
})

test('space after clicking a button plays once, not twice', async ({ page }) => {
  await withSettings(page, { countdown: 0 })
  await write(page, LONG)
  await begin(page)
  await page.getByTestId('play').click()
  expect(await isPlaying(page)).toBe(false)
  await page.keyboard.press('Space')
  expect(await isPlaying(page)).toBe(true)
})

test('click and drag to move, mirrored or upside down', async ({ page }) => {
  await withSettings(page, { countdown: 0, mirrorV: true })
  await write(page, LONG)
  await begin(page)
  await page.keyboard.press('Space')
  const a = await offset(page)
  // Upside down, the words still to come are above, and a drag down pulls them in.
  await page.mouse.move(600, 200)
  await page.mouse.down()
  await page.mouse.move(600, 230)
  await page.mouse.move(600, 430, { steps: 5 })
  await page.mouse.up()
  const b = await offset(page)
  expect(b - a).toBeGreaterThan(180)
  expect(b - a).toBeLessThan(220)
  await page.mouse.click(600, 200)
  // 200 from the top is 600 down the words' own screen; the line to read is at 192.
  await expect.poll(async () => Math.round(await offset(page) - b)).toBeCloseTo(600 - 192, -1)
})

test('the controls go while it plays and come back with the mouse', async ({ page }) => {
  await withSettings(page, { countdown: 0 })
  await write(page, LONG)
  await begin(page)
  await expect(page.getByTestId('strip')).toHaveCSS('opacity', '0')
  await page.mouse.move(300, 300)
  await page.mouse.move(320, 300)
  await expect(page.getByTestId('strip')).toHaveCSS('opacity', '1')
})

test('a pedal is given a new job in Tune this app, and it is reset', async ({ page }) => {
  await write(page, LONG)
  await page.getByRole('button', { name: /tune/i }).first().click()
  const tune = page.getByTestId('tune-rows')
  if (!(await tune.isVisible())) await page.getByText(/tune this app/i).first().click()
  await tune.getByTestId('pedal-box').click()
  await page.keyboard.press('F9')
  await expect(tune.getByText('That was F9.')).toBeVisible()
  await tune.getByTestId('job-F9').selectOption('blank')
  await tune.getByText('Off', { exact: true }).click()
  await page.keyboard.press('Escape')
  await begin(page)
  await page.keyboard.press('F9')
  await expect(page.getByTestId('layer')).toBeHidden()
})

test('each paragraph runs its own way, and mirroring leaves the layout alone', async ({ page }) => {
  await withSettings(page, { countdown: 0 })
  await write(page, 'English first.\nمرحبا بكم في العرض رقم 25 اليوم\nשלום לכולם, אלה 3 מילים\nسلام، امروز ۱۲ دقیقه وقت داریم')
  await begin(page)
  await page.keyboard.press('Space')
  const sides = () => page.locator('.pr-line').evaluateAll((els) => els.map((el) => getComputedStyle(el).direction))
  expect(await sides()).toEqual(['ltr', 'rtl', 'rtl', 'rtl'])
  await page.keyboard.press('m')
  expect(await sides()).toEqual(['ltr', 'rtl', 'rtl', 'rtl'])
})

test('nothing outside opens a connection unless the phone is asked for', async ({ page }) => {
  const sockets: string[] = []
  page.on('websocket', (ws) => sockets.push(ws.url()))
  await write(page, TEXT)
  await begin(page)
  await page.waitForTimeout(1500)
  expect(sockets.filter((u) => u.includes('/rtc/'))).toEqual([])
})

test('a size chosen on the wheel in Tune this app is kept', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: /tune/i }).first().click()
  await page.getByTestId('tune-size').click()
  await page.getByTestId('tune-rows').getByText('28 px', { exact: true }).click()
  await expect(page.getByTestId('tune-size')).toContainText('28 px')
  await page.reload()
  await page.getByRole('button', { name: /tune/i }).first().click()
  await expect(page.getByTestId('tune-size')).toContainText('28 px')
})

test('a hint put away stays away', async ({ page }) => {
  await page.goto('./')
  await page.getByTestId('hint-pause').getByRole('button').click()
  await expect(page.getByTestId('hint-pause')).toHaveCount(0)
  await page.reload()
  await expect(page.getByTestId('script')).toBeVisible()
  await expect(page.getByTestId('hint-pause')).toHaveCount(0)
})
