import Closet from './Closet'
import { supabase } from './lib/supabase'
import { useSession } from './lib/useSession'
import SignIn from './SignIn'

// The shell: sign in first, then the closet.
export default function App() {
  const session = useSession()

  return (
    <main className="app">
      <header>
        <h1>100 Hangers</h1>
      </header>

      {!supabase ? (
        <p className="hint">No Supabase keys yet. Copy web/.env.example to web/.env.local.</p>
      ) : session === undefined ? null : session === null ? (
        <SignIn />
      ) : (
        <>
          <Closet />
          <button type="button" className="link" onClick={() => supabase?.auth.signOut()}>
            Sign out
          </button>
        </>
      )}
    </main>
  )
}
