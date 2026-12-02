import { useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { AuthContext, type AgencyMembership } from './AuthContext'
import { getSupabaseClient } from '../lib/supabase/client'

interface MembershipResult {
  userId: string
  membership?: AgencyMembership | null
  error?: string
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'An unexpected authentication error occurred.'
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [client, setClient] = useState<ReturnType<typeof getSupabaseClient>>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [initializing, setInitializing] = useState(true)
  const [setupError, setSetupError] = useState<string | null>(null)
  const [membershipResult, setMembershipResult] = useState<MembershipResult | null>(null)

  useEffect(() => {
    let active = true
    let unsubscribe = () => {}

    try {
      const supabase = getSupabaseClient()
      if (!supabase) {
        void Promise.resolve().then(() => {
          if (!active) return
          setSetupError('Supabase is not configured. Add the project URL and anon key to enable the agency portal.')
          setInitializing(false)
        })
        return () => {
          active = false
        }
      }

      void Promise.resolve().then(() => {
        if (active) setClient(supabase)
      })

      const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
        if (active) setSession(nextSession)
      })
      unsubscribe = () => data.subscription.unsubscribe()

      void supabase.auth.getSession()
        .then(({ data: sessionData, error }) => {
          if (error) throw error
          if (active) {
            setSession(sessionData.session)
            setSetupError(null)
          }
        })
        .catch((error: unknown) => {
          if (active) setSetupError(errorMessage(error))
        })
        .finally(() => {
          if (active) setInitializing(false)
        })
    } catch (error) {
      void Promise.resolve().then(() => {
        if (!active) return
        setSetupError(errorMessage(error))
        setInitializing(false)
      })
    }

    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (!client || !session) return
    let active = true

    void client
      .from('agency_members')
      .select('agency_id, role')
      .eq('user_id', session.user.id)
      .maybeSingle()
      .then(
        ({ data, error }) => {
          if (!active) return
          if (error) {
            setMembershipResult({ userId: session.user.id, error: 'Your agency access could not be verified.' })
            return
          }
          setMembershipResult({
            userId: session.user.id,
            membership: data ? { agencyId: data.agency_id, role: data.role } : null,
          })
        },
        () => {
          if (active) setMembershipResult({ userId: session.user.id, error: 'Your agency access could not be verified.' })
        },
      )

    return () => {
      active = false
    }
  }, [client, session])

  const currentMembershipResult = membershipResult?.userId === session?.user.id ? membershipResult : null
  const membership = currentMembershipResult?.membership ?? null
  const accessError = setupError
    ?? currentMembershipResult?.error
    ?? (currentMembershipResult && !currentMembershipResult.membership
      ? 'This account is not a member of this agency.'
      : null)

  async function signIn(email: string, password: string) {
    if (!client) throw new Error('Supabase is not configured.')
    const { error } = await client.auth.signInWithPassword({ email, password })
    if (error) throw new Error(error.message)
  }

  async function signOut() {
    if (!client) throw new Error('Supabase is not configured.')
    const { error } = await client.auth.signOut()
    if (error) throw new Error(error.message)
  }

  return (
    <AuthContext.Provider
      value={{
        configured: client !== null,
        loading: initializing || (session !== null && currentMembershipResult === null),
        user: session?.user ?? null,
        membership,
        accessError,
        signIn,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
