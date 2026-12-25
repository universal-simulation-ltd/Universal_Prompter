import { useEffect } from 'react'
import { actionFor, keyName, mustCatch } from '../lib/keys.ts'
import { act } from './prompter.ts'
import { useSettings } from './settings.ts'

const isTyping = (el: EventTarget | null): boolean => {
  const tag = (el as HTMLElement | null)?.tagName
  return tag === 'TEXTAREA' || tag === 'SELECT' || (tag === 'INPUT' && (el as HTMLInputElement).type !== 'range') || (el as HTMLElement | null)?.isContentEditable === true
}

/** The keyboard, and any pedal or clicker, in one window. `quiet` while a sheet is in front. */
export function usePrompterKeys(win: Window, quiet: boolean): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target)) return
      const name = keyName(e)
      const action = actionFor(name, useSettings.getState().keys)
      if (!action && !mustCatch(name)) return
      if (quiet && !mustCatch(name)) return
      // A button reached with Tab is pressed with Enter; Space stays play and pause.
      e.preventDefault()
      e.stopPropagation()
      if (!action || quiet) return
      // A pedal held down repeats. Speeding up may; playing and pausing must not.
      if (e.repeat && action !== 'faster' && action !== 'slower') return
      act(action)
    }
    // Firefox presses a focused button on Space's way UP.
    const onUp = (e: KeyboardEvent) => {
      if (!quiet && !isTyping(e.target) && keyName(e) === 'Space') e.preventDefault()
    }
    win.addEventListener('keydown', onKey, true)
    win.addEventListener('keyup', onUp, true)
    return () => {
      win.removeEventListener('keydown', onKey, true)
      win.removeEventListener('keyup', onUp, true)
    }
  }, [win, quiet])
}
