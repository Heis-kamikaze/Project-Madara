import { PendingLabel } from '../components/ui/Loading'
import { notify } from '../lib/toast'
import { usePageMotion } from '../lib/usePageMotion'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { authErrorMessage } from '../auth/errors'
import { useAuth } from '../auth/useAuth'
import Field from '../components/ui/Field'
import { usePageTitle } from '../hooks/usePageTitle'
import { safeNext } from '../lib/safeNext'

export default function RegisterPage() {
  usePageTitle('Create an account')
  const { status, signUp, signInWithGoogle } = useAuth()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'), '/account')
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const motionRoot = usePageMotion({ revealKey: status !== 'signedIn' })

  if (status === 'signedIn') return <Navigate to={next} replace />

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await action()
      notify('success', 'Welcome to Aradam')
    } catch (err) {
      setError(authErrorMessage(err))
      notify('error', 'Unable to continue', authErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    void run(() => signUp({ email: email.trim(), password, displayName: displayName.trim() }))
  }

  return (
    <section ref={motionRoot} className="mx-auto max-w-sm pt-4 lg:pt-12">
      <p className="eyebrow">Membership</p>
      <h1 data-anim="reveal" className="mt-2 font-serif text-[28px]">
        Create Account
      </h1>
      <p className="mb-6 mt-2 text-[12.5px] leading-relaxed text-ink-soft">Join the Atelier to access private closets, consultations, and archival pieces made for you.</p>
      <form onSubmit={onSubmit}>
        <Field label="Your name">
          <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} autoComplete="name" required maxLength={80} />
        </Field>
        <Field label="Email">
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" required />
        </Field>
        <Field label="Password" hint="At least 6 characters">
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={6} required />
        </Field>
        <button type="submit" disabled={busy} className="btn btn-block">
          {busy ? <PendingLabel label="Creating your account…">Enter the Atelier</PendingLabel> : 'Enter the Atelier'}
        </button>
        {error ? <p role="alert">{error}</p> : null}
      </form>
      <button type="button" disabled={busy} onClick={() => void run(signInWithGoogle)} className="btn btn-outline btn-block mt-3">
        Continue with Google
      </button>
      <p className="mt-5 text-center text-[11.5px] text-ink-soft">
        Already a member?{' '}
        <Link to={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-gold underline">
          Sign In
        </Link>
      </p>
    </section>
  )
}
