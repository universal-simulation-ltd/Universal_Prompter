// Keeps the screen on while the words are on it. A browser drops the hold
// whenever the page is hidden and never takes it back, so it is asked for
// again each time the page returns. The page asked is the one the words are
// in: the floating window while that is open.
import { useEffect, useState } from 'react'

/** True once we know the screen may go to sleep: the browser can't hold it, or said no. */
export function useAwake(active: boolean, doc: Document): boolean {
  const [maySleep, setMaySleep] = useState(false)
  useEffect(() => {
    if (!active) return
    const nav = doc.defaultView?.navigator
    if (!nav || !('wakeLock' in nav)) {
      setMaySleep(true)
      return
    }
    let lock: WakeLockSentinel | null = null
    let asking = false
    let done = false
    const hold = () => {
      if (done || asking || doc.visibilityState !== 'visible' || (lock && !lock.released)) return
      asking = true
      nav.wakeLock.request('screen')
        .then((got) => {
          if (done) void got.release().catch(() => {})
          else { lock = got; setMaySleep(false) }
        })
        .catch(() => { if (!done) setMaySleep(true) })
        .finally(() => { asking = false })
    }
    hold()
    doc.addEventListener('visibilitychange', hold)
    return () => {
      done = true
      doc.removeEventListener('visibilitychange', hold)
      void lock?.release().catch(() => {})
      setMaySleep(false)
    }
  }, [active, doc])
  return maySleep
}
