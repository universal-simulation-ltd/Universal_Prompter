// A small window that stays on top of everything else (Document
// Picture-in-Picture: Chrome and Edge on a computer, newer Firefox). Elsewhere
// an ordinary small window, which does not stay on top, and the app says so.
// It can only open from a click, and only the person can move it.

interface DocumentPictureInPicture {
  requestWindow(options?: { width?: number; height?: number }): Promise<Window>
}

const pip = (): DocumentPictureInPicture | undefined =>
  (window as unknown as { documentPictureInPicture?: DocumentPictureInPicture }).documentPictureInPicture

export const canStayOnTop = (): boolean => pip() !== undefined

/** Phones and tablets have neither kind that is any use here. */
export const canFloat = (): boolean => canStayOnTop() || !matchMedia('(pointer: coarse)').matches

const SIZE = { width: 640, height: 360 }

export async function openFloat(title: string): Promise<Window | null> {
  let win: Window | null = null
  try {
    win = (await pip()?.requestWindow(SIZE)) ?? null
  } catch { /* refused: fall through to the ordinary window */ }
  win ??= window.open('', '', `popup,width=${SIZE.width},height=${SIZE.height}`)
  if (!win) return null
  dress(win, title)
  return win
}

/** The new window starts with nothing: give it this page's styles and an empty body. */
function dress(win: Window, title: string): void {
  const { head, body, documentElement: html } = win.document
  win.document.title = title
  html.lang = document.documentElement.lang
  for (const sheet of document.querySelectorAll('style, link[rel="stylesheet"]')) {
    const copy = win.document.importNode(sheet, true)
    // The new page has no address of its own to work a relative one out from.
    if (sheet instanceof HTMLLinkElement) copy.setAttribute('href', sheet.href)
    head.append(copy)
  }
  body.style.margin = '0'
  body.style.background = '#000'
}
