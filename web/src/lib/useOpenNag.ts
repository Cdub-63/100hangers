import { useEffect, useState } from 'react'

// Counts as "opening the app" when you come back after at least this long away.
// Short trips (the photo picker, a quick app switch) don't pop the nag again.
const AWAY_MS = 30 * 1000

// True each time the app opens until you dismiss it. Opening means a cold start or
// coming back to the foreground after AWAY_MS.
export function useOpenNag(): { open: boolean; dismiss: () => void } {
  const [opens, setOpens] = useState(1)
  const [dismissed, setDismissed] = useState(0)

  useEffect(() => {
    let hiddenAt: number | null = null
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now()
      } else if (hiddenAt !== null && Date.now() - hiddenAt >= AWAY_MS) {
        setOpens((n) => n + 1)
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  return { open: opens !== dismissed, dismiss: () => setDismissed(opens) }
}
