import { createContext, useContext } from 'react'
import type { User } from '@supabase/supabase-js'

export interface AgencyMembership {
  agencyId: string
  role: 'admin' | 'agent'
}

export interface AuthContextValue {
  configured: boolean
  loading: boolean
  user: User | null
  membership: AgencyMembership | null
  accessError: string | null
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider.')
  return context
}
