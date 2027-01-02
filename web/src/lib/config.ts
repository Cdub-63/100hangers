// The cap rules, mirrored from the database so the UI can nag before the DB says no.
// The database is the source of truth (see supabase/migrations). Keep these in sync.
export const HANGER_LIMIT = 100
export const FLEX_OVERFLOW = 10

export type ClosetMode = 'strict' | 'flex'

export function hardCap(mode: ClosetMode): number {
  return mode === 'strict' ? HANGER_LIMIT : HANGER_LIMIT + FLEX_OVERFLOW
}

// The cap trigger's own words. Shown when the closet is already full, so you see why
// before you tap anything. The database still raises it if an add gets that far.
export const FULL_MESSAGE = 'Closet is full. Trade something out first.'
