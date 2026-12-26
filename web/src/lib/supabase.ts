import { createClient } from '@supabase/supabase-js'

// These two values are safe to ship in a browser app: the anon (publishable) key
// only does what Row Level Security allows. Never put the service_role key here.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabase =
  url && anonKey
    ? createClient(url, anonKey, {
        auth: {
          // PKCE: the emailed link carries a one-time code, not the tokens themselves.
          // The browser that asked for the link proves it with a secret it kept.
          flowType: 'pkce',
          // Keep the session in localStorage so you stay signed in after closing the app.
          persistSession: true,
          // Renew the short-lived access token in the background before it expires.
          autoRefreshToken: true,
          // When you land back from the emailed link, finish the sign-in from the URL.
          detectSessionInUrl: true,
        },
      })
    : null
