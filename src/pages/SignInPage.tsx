import { useState, type FormEvent } from 'react'
import { z } from 'zod'
import { Navigate } from 'react-router-dom'
import { Navbar } from '../components/Navbar'
import { useAuth } from '../contexts/AuthContext'
import { usePageMetadata } from '../hooks/usePageMetadata'
import { agencyConfig } from '../config/agency.config'

const signInSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
})

export function SignInPage() {
  const { configured, loading, user, membership, accessError, signIn, signOut } = useAuth()
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [signOutError, setSignOutError] = useState('')
  usePageMetadata(`Agency sign in | ${agencyConfig.brand.name}`, `Secure sign in for the ${agencyConfig.brand.name} agency portal.`)

  async function handleSignOut() {
    setSignOutError('')
    try {
      await signOut()
    } catch (error) {
      setSignOutError(error instanceof Error ? error.message : 'Unable to sign out.')
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError('')
    const formData = new FormData(event.currentTarget)
    const result = signInSchema.safeParse({
      email: formData.get('email'),
      password: formData.get('password'),
    })

    if (!result.success) {
      setFormError(result.error.issues[0]?.message ?? 'Check your sign-in details.')
      return
    }

    setSubmitting(true)
    try {
      await signIn(result.data.email, result.data.password)
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Unable to sign in. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return <main className="min-h-screen bg-[var(--agency-color-ink)] px-5 pt-40 text-center text-sm text-white/60" role="status">Checking your agency access…</main>
  }

  if (user && membership) return <Navigate to="/dashboard" replace />

  return (
    <div className="min-h-screen bg-[var(--agency-color-ink)] text-[var(--agency-color-text)]">
      <Navbar />
      <main className="px-5 pb-24 pt-36 sm:px-8">
        <section className="mx-auto max-w-lg border border-white/10 bg-white/[0.025] p-7 sm:p-10">
          <p className="text-[10px] uppercase tracking-[0.2em] text-[var(--agency-color-accent)]">Agency portal</p>
          <h1 className="mt-4 font-serif-display text-4xl">{agencyConfig.copy.signInHeadline}</h1>
          <p className="mt-3 text-sm leading-6 text-white/55">{agencyConfig.copy.signInIntroduction}</p>

          {!configured && (
            <p role="alert" className="mt-6 border border-amber-200/20 bg-amber-200/5 p-4 text-sm text-amber-100/80">
              {accessError ?? 'Supabase is not configured.'} Configure the project before enabling the agency portal.
            </p>
          )}
          {user && !membership && (
            <div role="alert" className="mt-6 border border-red-300/25 bg-red-300/5 p-4 text-sm text-red-100/85">
              {accessError ?? 'This account has no agency membership.'}
              <button type="button" onClick={() => void handleSignOut()} className="mt-4 block underline underline-offset-4">Sign out</button>
            </div>
          )}
          {signOutError && <p role="alert" className="mt-4 text-sm text-red-300">{signOutError}</p>}
          {configured && accessError && !user && (
            <p role="alert" className="mt-6 border border-red-300/25 bg-red-300/5 p-4 text-sm text-red-100/85">{accessError}</p>
          )}

          {configured && !user && (
            <form onSubmit={handleSubmit} className="mt-8 grid gap-5">
              <label htmlFor="signin-email" className="grid gap-2 text-[10px] uppercase tracking-[0.15em] text-white/55">
                Email address
                <input id="signin-email" name="email" type="email" autoComplete="email" required className="h-12 border border-white/15 bg-[var(--agency-color-panel)] px-3 text-sm normal-case tracking-normal text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--agency-color-accent)]" />
              </label>
              <label htmlFor="signin-password" className="grid gap-2 text-[10px] uppercase tracking-[0.15em] text-white/55">
                Password
                <input id="signin-password" name="password" type="password" autoComplete="current-password" required className="h-12 border border-white/15 bg-[var(--agency-color-panel)] px-3 text-sm normal-case tracking-normal text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--agency-color-accent)]" />
              </label>
              {formError && <p role="alert" className="text-sm text-red-300">{formError}</p>}
              <button type="submit" disabled={submitting} className="bg-[var(--agency-color-accent)] px-6 py-4 text-xs font-bold uppercase tracking-[0.16em] text-[var(--agency-color-ink)] transition hover:bg-[var(--agency-color-accent-hover)] disabled:cursor-wait disabled:opacity-60">
                {submitting ? 'Signing in…' : 'Sign in'}
              </button>
              <p className="text-xs leading-5 text-white/40">Accounts are created by your agency administrator. Public registration is disabled.</p>
            </form>
          )}
        </section>
      </main>
    </div>
  )
}
