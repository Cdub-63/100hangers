import { useState, type FormEvent } from 'react'
import { supabase } from './lib/supabase'

type Step = 'email' | 'sent'

// Passwordless sign-in. Supabase emails you a link, and a code if the email
// template includes one (see docs/runbooks/auth-setup.md).
// Sign-ups are off, so this only works for accounts that already exist.
export default function SignIn() {
  const [step, setStep] = useState<Step>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!supabase) return null
  const auth = supabase.auth

  async function sendEmail(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const { error } = await auth.signInWithOtp({
      email: email.trim(),
      options: {
        // Never create an account from this screen.
        shouldCreateUser: false,
        // Come back to this app (localhost or the Pages URL) after the link is tapped.
        emailRedirectTo: window.location.origin + import.meta.env.BASE_URL,
      },
    })
    setBusy(false)
    if (error) setError(friendly(error.message))
    else setStep('sent')
  }

  async function verifyCode(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const { error } = await auth.verifyOtp({
      email: email.trim(),
      token: code.trim(),
      type: 'email',
    })
    setBusy(false)
    // On success, onAuthStateChange in useSession swaps this screen out.
    if (error) setError(friendly(error.message))
  }

  return (
    <section className="signin">
      {step === 'email' ? (
        <form onSubmit={sendEmail}>
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <button type="submit" disabled={busy}>
            {busy ? 'Sending…' : 'Email me a sign-in link'}
          </button>
        </form>
      ) : (
        <form onSubmit={verifyCode}>
          <p>
            Check {email} for your sign-in email. Tap the link, or type the code here.
          </p>
          <label htmlFor="code">Code</label>
          <input
            id="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6,10}"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <button type="submit" disabled={busy || code.trim() === ''}>
            {busy ? 'Checking…' : 'Sign in with code'}
          </button>
          <button
            type="button"
            className="link"
            onClick={() => {
              setStep('email')
              setCode('')
              setError(null)
            }}
          >
            Use a different email
          </button>
        </form>
      )}
      {error && <p className="error">{error}</p>}
    </section>
  )
}

// Turn Supabase's messages into plain ones for the few cases that matter.
function friendly(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('signups not allowed') || m.includes('user not found'))
    return "That email isn't set up for 100 Hangers."
  if (m.includes('rate limit') || m.includes('security purposes'))
    return 'Too many emails just now. Wait a minute and try again.'
  if (m.includes('expired') || m.includes('invalid'))
    return "That code didn't work. It may have expired, so send a new email."
  return message
}
