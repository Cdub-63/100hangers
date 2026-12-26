import { HANGER_LIMIT } from './lib/config'
import { supabase } from './lib/supabase'
import { useSession } from './lib/useSession'
import SignIn from './SignIn'

// Placeholder shell. Phase 1 issues replace the body with the closet grid.
export default function App() {
  const session = useSession()
  const count = 0

  return (
    <main className="app">
      <header>
        <h1>100 Hangers</h1>
        {session && (
          <p className="counter">
            {count} / {HANGER_LIMIT}
          </p>
        )}
      </header>

      {!supabase ? (
        <p className="hint">No Supabase keys yet. Copy web/.env.example to web/.env.local.</p>
      ) : session === undefined ? null : session === null ? (
        <SignIn />
      ) : (
        <>
          <p className="hint">Signed in as {session.user.email}. Closet grid coming next.</p>
          <button type="button" className="link" onClick={() => supabase?.auth.signOut()}>
            Sign out
          </button>
        </>
      )}
    </main>
  )
}
