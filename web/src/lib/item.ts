import { supabase } from './supabase'

// The details you can fill in from the couch. Every one is optional: a photo is enough.
export const ITEM_FIELDS = [
  'name',
  'brand',
  'color',
  'us_size',
  'condition',
  'acquired_on',
  'notes',
] as const

export type ItemField = (typeof ITEM_FIELDS)[number]
export type ItemDetails = Record<ItemField, string | null>

// Reads one item's details. RLS means you only ever get your own.
export async function fetchItemDetails(id: string): Promise<ItemDetails> {
  if (!supabase) throw new Error('No Supabase keys')
  const { data, error } = await supabase.from('items').select(ITEM_FIELDS.join(', ')).eq('id', id).single()
  if (error) throw error
  return data as unknown as ItemDetails
}

// Saves only the fields you changed. Blank means "not known", so it's stored as null.
// The database only lets the app update these columns (see the #10 migration).
export async function saveItemDetails(id: string, changes: Partial<ItemDetails>): Promise<void> {
  if (!supabase) throw new Error('No Supabase keys')
  if (Object.keys(changes).length === 0) return
  const { error } = await supabase.from('items').update(changes).eq('id', id)
  if (error) throw error
}

// How an item can leave the closet. Matches the exit_reason enum in the database.
export const EXIT_REASONS = [
  ['donated', 'Donated'],
  ['sold', 'Sold'],
  ['traded', 'Traded'],
  ['gifted', 'Gifted'],
  ['trashed', 'Trashed'],
] as const

export type ExitReason = (typeof EXIT_REASONS)[number][0]

// Takes an item off its hanger. The row stays for history; the counter drops because
// closet_status only counts rows with no removed_at. The database requires a reason.
export async function removeItem(id: string, reason: ExitReason): Promise<void> {
  if (!supabase) throw new Error('No Supabase keys')
  const { error } = await supabase
    .from('items')
    .update({ removed_at: new Date().toISOString(), exit_reason: reason })
    .eq('id', id)
  if (error) throw error
}
