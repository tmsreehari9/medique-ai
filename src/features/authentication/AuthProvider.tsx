import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, isSupabaseConfigured } from '@/lib/supabase'
import type { AppRole } from '@/types'

interface AuthState { session: Session | null; roles: AppRole[]; loading: boolean; signOut: () => Promise<void> }
const Ctx = createContext<AuthState>({ session: null, roles: [], loading: true, signOut: async () => {} })
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [sessionReady, setSessionReady] = useState(!isSupabaseConfigured)
  const [rolesState, setRolesState] = useState<{ userId: string | null; roles: AppRole[] }>({ userId: null, roles: [] })

  useEffect(() => {
    if (!isSupabaseConfigured) return
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setSessionReady(true) })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s); setSessionReady(true)
      if (!s) setRolesState({ userId: null, roles: [] })
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) return
    let cancelled = false
    const uid = session.user.id
    supabase.from('user_roles').select('role').eq('user_id', uid).then(({ data }) => {
      if (!cancelled) setRolesState({ userId: uid, roles: (data ?? []).map((r) => r.role as AppRole) })
    }, () => {
      if (!cancelled) setRolesState({ userId: uid, roles: [] })
    })
    return () => { cancelled = true }
  }, [session?.user.id])

  const roles = session && rolesState.userId === session.user.id ? rolesState.roles : []
  const loading = !sessionReady || Boolean(session && rolesState.userId !== session.user.id)

  const signOut = async () => {
    if (roles.includes('doctor')) await supabase.rpc('end_doctor_session').then(undefined, () => undefined)
    await supabase.auth.signOut()
  }

  return <Ctx.Provider value={{ session, roles, loading, signOut }}>{children}</Ctx.Provider>
}
