import type { ClosetMode } from './config'
import { supabase } from './supabase'

// Strict or Flex. One upsert on your closet_settings row: the column grant only lets
// the app set `mode`, RLS keeps it to your row, and a trigger refuses Strict while
// you hold more than 100.
export async function setMode(mode: ClosetMode): Promise<void> {
  if (!supabase) throw new Error('No Supabase keys')
  const { error } = await supabase.from('closet_settings').upsert({ mode }, { onConflict: 'user_id' })
  if (error) throw error
}
