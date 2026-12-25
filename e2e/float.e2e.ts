import { expect, test } from '@playwright/test'
import { LONG, begin, withSettings, write } from './helpers.ts'

// A browser under test has no floating window to look at, so these drive the
// ordinary small one; the words, the keys and leaving are the same code.
test('the words run in a small window, and its keys and this page’s both work', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium')
  await page.addInitScript(() => { Reflect.deleteProperty(window, 'documentPictureInPicture') })
  await withSettings(page, { countdown: 0 })
  await write(page, LONG)
  const opening = page.waitForEvent('popup')
  await page.getByRole('button', { name: 'Open in a small window' }).click()
  const small = await opening
  await expect(small.getByTestId('stage')).toBeVisible()
  await expect(page.getByTestId('float-note')).toContainText('can’t keep it on top')
  const top = () => small.getByTestId('layer').evaluate((el) => el.getBoundingClientRect().top)
  const moving = async () => { const a = await top(); await small.waitForTimeout(400); return (await top()) !== a }
  await expect.poll(moving).toBe(true)
  // Styled like the page: the words fill it, on black.
  await expect(small.getByTestId('stage')).toHaveCSS('position', 'absolute')
  await small.keyboard.press('Space')
  expect(await moving()).toBe(false)
  await page.getByTestId('float-note').click()
  await page.keyboard.press('Space')
  expect(await moving()).toBe(true)
  const closing = small.waitForEvent('close')
  await page.getByRole('button', { name: 'Close the window' }).click()
  await closing
  await expect(page.getByTestId('float-note')).toBeHidden()
  await begin(page)
})

test('closing the window by its own button ends the reading', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium')
  await page.addInitScript(() => { Reflect.deleteProperty(window, 'documentPictureInPicture') })
  await write(page, LONG)
  const opening = page.waitForEvent('popup')
  await page.getByTestId('float').click()
  const small = await opening
  await expect(small.getByTestId('stage')).toBeVisible()
  await small.close()
  await expect(page.getByTestId('float-note')).toBeHidden()
  await expect(page.getByTestId('start')).toBeEnabled()
})
