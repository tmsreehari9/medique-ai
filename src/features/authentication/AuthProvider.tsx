import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, isSupabaseConfigured } from '@/lib/supabase'
import type { AppRole } from '@/types'

interface AuthState { session: Session | null; roles: AppRole[]; loading: boolean; signOut: () => Promise<void> }
const Ctx = createContext<AuthState>({ session: null, roles: [], loading: true, signOut: async () => {} })
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [roles, setRoles] = useState<AppRole[]>([])
  const [loading, setLoading] = useState(isSupabaseConfigured)

  useEffect(() => {
    if (!isSupabaseConfigured) return
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); if (!data.session) setLoading(false) })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { setSession(s); if (!s) { setRoles([]); setLoading(false) } })
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) return
    supabase.from('user_roles').select('role').eq('user_id', session.user.id).then(({ data }) => {
      setRoles((data ?? []).map((r) => r.role as AppRole)); setLoading(false)
    })
  }, [session])

  return <Ctx.Provider value={{ session, roles, loading, signOut: async () => { await supabase.auth.signOut() } }}>{children}</Ctx.Provider>
}
