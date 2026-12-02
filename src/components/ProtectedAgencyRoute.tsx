import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

export function ProtectedAgencyRoute({ children }: { children: ReactNode }) {
  const { loading, user, membership } = useAuth()

  if (loading) {
    return <main className="min-h-screen bg-[var(--agency-color-ink)] px-5 pt-40 text-center text-sm text-white/60" role="status">Verifying agency access…</main>
  }

  if (!user || !membership) return <Navigate to="/login" replace />
  return children
}
