import { Navigate, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAuth } from './AuthProvider'
import type { AppRole } from '@/types'

// UX guard only. The database (RLS) is the real gate.
export function ProtectedRoute({ allow, children }: { allow?: AppRole[]; children: ReactNode }) {
  const { session, roles, loading } = useAuth()
  const loc = useLocation()
  if (loading) return <p className="p-10 text-mute" role="status">Checking your session…</p>
  if (!session) return <Navigate to="/login" state={{ from: loc.pathname }} replace />
  if (!session.user.email_confirmed_at) return <Navigate to="/login" replace />
  if (allow && !roles.some((r) => allow.includes(r))) return <Navigate to="/" replace />
  return <>{children}</>
}
