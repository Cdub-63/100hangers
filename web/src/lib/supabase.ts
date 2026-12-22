import { createClient } from '@supabase/supabase-js'

// These two values are safe to ship in a browser app: the anon key only does
// what Row Level Security allows. Never put the service_role key here.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabase = url && anonKey ? createClient(url, anonKey) : null
