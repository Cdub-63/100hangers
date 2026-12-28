import { useCallback, useEffect, useState } from 'react'
import { hardCap, HANGER_LIMIT, type ClosetMode } from './config'
import { supabase } from './supabase'

export type ClosetItem = {
  id: string
  name: string | null
  photoUrl: string | null
}

export type Closet = {
  used: number
  limit: number
  cap: number
  mode: ClosetMode
  items: ClosetItem[]
}

// Signed photo links last an hour. The app refetches when it comes back to the
// foreground, so a home screen app left open overnight gets fresh links.
const PHOTO_URL_SECONDS = 60 * 60

// Reads the counter from the closet_status view and the active items for the grid.
// RLS means both only ever return the signed-in user's rows.
async function fetchCloset(): Promise<Closet> {
  if (!supabase) throw new Error('No Supabase keys')
  const [status, items] = await Promise.all([
    supabase.from('closet_status').select('mode, hanger_limit, hard_cap, hangers_used').maybeSingle(),
    supabase
      .from('items')
      .select('id, name, photo_path')
      .is('removed_at', null)
      .order('created_at', { ascending: false }),
  ])
  if (status.error) throw status.error
  if (items.error) throw items.error

  // No settings row yet means no items yet: the cap trigger makes the row with the first item.
  const mode: ClosetMode = status.data?.mode ?? 'flex'
  const rows = items.data ?? []

  // One request signs every photo path, instead of one request per photo.
  const urls = new Map<string, string>()
  if (rows.length > 0) {
    const signed = await supabase.storage.from('item-photos').createSignedUrls(
      rows.map((r) => r.photo_path),
      PHOTO_URL_SECONDS,
    )
    if (signed.error) throw signed.error
    for (const s of signed.data) {
      if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl)
    }
  }

  return {
    used: status.data?.hangers_used ?? rows.length,
    limit: status.data?.hanger_limit ?? HANGER_LIMIT,
    cap: status.data?.hard_cap ?? hardCap(mode),
    mode,
    items: rows.map((r) => ({ id: r.id, name: r.name, photoUrl: urls.get(r.photo_path) ?? null })),
  }
}

export function useCloset(): {
  closet: Closet | null
  error: string | null
  reload: () => void
} {
  const [closet, setCloset] = useState<Closet | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let current = true
    fetchCloset().then(
      (next) => {
        if (!current) return
        setError(null)
        setCloset(next)
      },
      (e: unknown) => {
        if (current) setError((e as { message?: string })?.message ?? String(e))
      },
    )
    return () => {
      current = false
    }
  }, [tick])

  // Refetch when the app comes back to the foreground.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') setTick((t) => t + 1)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  const reload = useCallback(() => setTick((t) => t + 1), [])
  return { closet, error, reload }
}
