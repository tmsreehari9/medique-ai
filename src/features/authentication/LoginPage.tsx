import GoogleButton from './GoogleButton'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { supabase, isSupabaseConfigured } from '@/lib/supabase'
import { homeFor } from '@/lib/roles'
import type { AppRole } from '@/types'

const emailSchema = z.string().trim().email('Enter a valid email address')
const COOLDOWN = 60

export default function LoginPage() {
  const nav = useNavigate()
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)
  const [wait, setWait] = useState(0)

  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t) }, [wait])

  async function sendCode(e?: FormEvent) {
    e?.preventDefault()
    const parsed = emailSchema.safeParse(email)
    if (!parsed.success) return setMsg({ kind: 'err', text: parsed.error.issues[0].message })
    setBusy(true); setMsg(null)
    // shouldCreateUser:false -> sign-in only. New patients register on /register.
    const { error } = await supabase.auth.signInWithOtp({ email: parsed.data, options: { shouldCreateUser: false } })
    setBusy(false)
    if (error) return setMsg({ kind: 'err', text: error.message.includes('rate') ? 'Too many requests. Please wait a minute and try again.' : 'We could not send a code to that address. Check it, or register first.' })
    setStep('code'); setWait(COOLDOWN); setMsg({ kind: 'ok', text: 'We sent a 6-digit code to your email. It expires shortly.' })
  }

  async function verify(e: FormEvent) {
    e.preventDefault()
    if (!/^\d{6}$/.test(code)) return setMsg({ kind: 'err', text: 'Enter the 6-digit code.' })
    setBusy(true); setMsg(null)
    const { data, error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code, type: 'email' })
    if (error || !data.user) { setBusy(false); return setMsg({ kind: 'err', text: 'That code is incorrect or has expired. Request a new one.' }) }
    const { data: rows } = await supabase.from('user_roles').select('role').eq('user_id', data.user.id)
    nav(homeFor((rows ?? []).map((r) => r.role as AppRole)), { replace: true })
  }

  return (
    <main className="mx-auto grid min-h-[80vh] max-w-5xl items-center gap-10 px-5 py-16 md:grid-cols-2">
      <section aria-hidden className="hidden md:block">
        <h1 className="text-5xl font-bold leading-tight">Your care, one secure sign-in away.</h1>
        <p className="mt-4 max-w-sm text-mute">Use your email to get a one-time code. No password to remember.</p>
      </section>
      <section className="glass rounded-glass p-8">
        <h2 className="text-2xl font-bold">{step === 'email' ? 'Sign in' : 'Enter your code'}</h2>
        {!isSupabaseConfigured && <p role="alert" className="mt-3 rounded-pane bg-warn/15 p-3 text-sm">Supabase is not configured yet. Add your keys to .env.local (see README).</p>}
        {step === 'email' && <GoogleButton />}
        {step === 'email' ? (
          <form onSubmit={sendCode} className="mt-6 space-y-4" noValidate>
            <label className="block text-sm font-medium" htmlFor="email">Email address</label>
            <input id="email" className="field" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <button className="btn btn-primary w-full" disabled={busy || !isSupabaseConfigured}>{busy ? 'Sending…' : 'Send code'}</button>
          </form>
        ) : (
          <form onSubmit={verify} className="mt-6 space-y-4" noValidate>
            <label className="block text-sm font-medium" htmlFor="code">6-digit code sent to {email}</label>
            <input id="code" className="field text-center text-2xl tracking-[0.5em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
              value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
            <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Verifying…' : 'Verify and sign in'}</button>
            <button type="button" className="btn btn-glass w-full" disabled={wait > 0 || busy} onClick={() => sendCode()}>
              {wait > 0 ? `Resend code in ${wait}s` : 'Resend code'}
            </button>
          </form>
        )}
        <p className="mt-6 space-x-4 text-sm">
          <Link className="font-semibold text-brand" to="/login/password">Use a password</Link>
          <Link className="font-semibold text-brand" to="/register">Create account</Link>
        </p>
        {msg && <p role={msg.kind === 'err' ? 'alert' : 'status'} className={`mt-4 text-sm ${msg.kind === 'err' ? 'text-crit' : 'text-ok'}`}>{msg.text}</p>}
      </section>
    </main>
  )
}
