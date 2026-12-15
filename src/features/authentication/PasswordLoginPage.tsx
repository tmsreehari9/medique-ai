import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase, isSupabaseConfigured } from '@/lib/supabase'
import { homeFor } from '@/lib/roles'
import { Field } from '@/components/ui/Field'
import type { AppRole } from '@/types'

export default function PasswordLoginPage() {
  const nav = useNavigate()
  const [email, setEmail] = useState(''); const [pw, setPw] = useState('')
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!email || !pw) return setErr('Enter your email and password.')
    setBusy(true); setErr(null)
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password: pw })
    if (error || !data.user) {
      setBusy(false)
      const msg = error?.message.toLowerCase() ?? ''
      return setErr(msg.includes('confirm') ? 'Confirm your email first. Use the code we sent, or sign in with an email code.' : msg.includes('rate') ? 'Too many sign-in attempts. Please wait a minute and try again.' : 'Email or password is incorrect.')
    }
    const { data: rows } = await supabase.from('user_roles').select('role').eq('user_id', data.user.id)
    nav(homeFor((rows ?? []).map((r) => r.role as AppRole)), { replace: true })
  }

  return (
    <main className="mx-auto w-[min(480px,calc(100%-24px))] py-16">
      <section className="glass rounded-glass p-8">
        <h1 className="text-2xl font-bold">Sign in with password</h1>
        {!isSupabaseConfigured && <p role="alert" className="mt-3 rounded-pane bg-warn/15 p-3 text-sm">Supabase is not configured yet.</p>}
        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          <Field label="Email address" name="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Field label="Password" name="password" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />
          <button className="btn btn-primary w-full" disabled={busy || !isSupabaseConfigured}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
        {err && <p role="alert" className="mt-4 text-sm text-crit">{err}</p>}
        <p className="mt-6 space-x-4 text-sm">
          <Link className="font-semibold text-brand" to="/forgot-password">Forgot password</Link>
          <Link className="font-semibold text-brand" to="/login">Use an email code</Link>
          <Link className="font-semibold text-brand" to="/register">Create account</Link>
        </p>
      </section>
    </main>
  )
}
