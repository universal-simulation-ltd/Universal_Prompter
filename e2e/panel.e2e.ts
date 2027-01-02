import { expect, test } from '@playwright/test'
import { LONG, TEXT, isPlaying, withSettings, write } from './helpers.ts'

// Universal Recorder shows the prompter in a frame of its own page.
test('the panel: a saved script, played and left, with nothing around it', async ({ page }) => {
  await withSettings(page, { countdown: 0 })
  await write(page, TEXT)
  await expect(page.getByTestId('script-row')).toHaveCount(1)
  await page.goto('?panel=1')
  await expect(page.getByRole('navigation')).toHaveCount(0)
  await expect(page.getByTestId('script')).toHaveValue(TEXT)
  await page.getByRole('button', { name: 'New script' }).click()
  await page.getByTestId('script').fill(LONG)
  await page.getByTestId('start').click()
  await expect.poll(() => isPlaying(page)).toBe(true)
  // Never full screen: it is only part of somebody else's page.
  expect(await page.evaluate(() => document.fullscreenElement === null)).toBe(true)
  await page.getByRole('button', { name: 'Leave' }).click()
  await page.getByTestId('panel-pick').selectOption({ label: 'The first line of the talk.' })
  await expect(page.getByTestId('script')).toHaveValue(TEXT)
})
