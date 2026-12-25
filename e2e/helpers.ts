import { expect, type Page } from '@playwright/test'

export const TEXT = ['The first line of the talk.', 'A second paragraph with a few more words in it to read.', '[pause]', 'The third paragraph.', 'And the last one.'].join('\n\n')
export const LONG = Array.from({ length: 60 }, (_, i) => `Paragraph ${i + 1} has some words to read aloud, about as many as people put in one.`).join('\n\n')

export async function write(page: Page, text: string): Promise<void> {
  await page.goto('')
  await page.getByTestId('script').fill(text)
}

/** Settings as Tune this app would leave them. */
export async function withSettings(page: Page, settings: object): Promise<void> {
  await page.addInitScript((s) => {
    if (!localStorage.getItem('universal-prompter:settings:v1')) localStorage.setItem('universal-prompter:settings:v1', JSON.stringify(s))
  }, settings)
}

/** How far the words have moved, px up from where they start. */
export const offset = (page: Page): Promise<number> =>
  page.getByTestId('layer').evaluate((el) => -new DOMMatrix(getComputedStyle(el).transform).m42)

export const isPlaying = async (page: Page): Promise<boolean> => {
  const a = await offset(page)
  await page.waitForTimeout(300)
  return (await offset(page)) !== a
}

export async function begin(page: Page): Promise<void> {
  await page.getByTestId('start').click()
  await expect(page.getByTestId('stage')).toBeVisible()
}
