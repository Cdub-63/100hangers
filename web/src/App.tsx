import { HANGER_LIMIT } from './lib/config'
import { supabase } from './lib/supabase'

// Placeholder shell. Phase 1 issues replace this with the closet grid.
export default function App() {
  const count = 0

  return (
    <main className="app">
      <header>
        <h1>100 Hangers</h1>
        <p className="counter">
          {count} / {HANGER_LIMIT}
        </p>
      </header>
      <p className="hint">
        {supabase
          ? 'Connected to Supabase. Closet grid coming next.'
          : 'No Supabase keys yet. Copy web/.env.example to web/.env.local.'}
      </p>
    </main>
  )
}
