import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { Field } from '@/components/ui/Field'
import { email as emailSchema, password as pwSchema } from './schemas'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState(''); const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  async function submit(e: FormEvent) {
    e.preventDefault()
    const p = emailSchema.safeParse(email)
    if (!p.success) return setMsg({ ok: false, text: p.error.issues[0].message })
    setBusy(true)
    await supabase.auth.resetPasswordForEmail(p.data, { redirectTo: `${location.origin}/reset-password` })
    setBusy(false)
    // Same message whether or not the account exists, so addresses cannot be probed.
    setMsg({ ok: true, text: 'If that address has an account, a reset link is on its way.' })
  }
  return (
    <main className="mx-auto w-[min(480px,calc(100%-24px))] py-16">
      <section className="glass rounded-glass p-8">
        <h1 className="text-2xl font-bold">Reset your password</h1>
        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          <Field label="Email address" name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
        </form>
        {msg && <p role={msg.ok ? 'status' : 'alert'} className={`mt-4 text-sm ${msg.ok ? 'text-ok' : 'text-crit'}`}>{msg.text}</p>}
        <Link to="/login/password" className="mt-6 inline-block text-sm font-semibold text-brand">Back to sign in</Link>
      </section>
    </main>
  )
}

export function ResetPasswordPage() {
  const nav = useNavigate()
  const [ready, setReady] = useState(false)
  const [pw, setPw] = useState(''); const [pw2, setPw2] = useState('')
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setReady(!!data.session))
    const { data: sub } = supabase.auth.onAuthStateChange((ev) => { if (ev === 'PASSWORD_RECOVERY') setReady(true) })
    return () => sub.subscription.unsubscribe()
  }, [])

  async function submit(e: FormEvent) {
    e.preventDefault()
    const p = pwSchema.safeParse(pw)
    if (!p.success) return setErr(p.error.issues[0].message)
    if (pw !== pw2) return setErr('Passwords do not match')
    setBusy(true); setErr(null)
    const { error } = await supabase.auth.updateUser({ password: pw })
    setBusy(false)
    if (error) return setErr('Could not update your password. The link may have expired. Request a new one.')
    nav('/portal', { replace: true })
  }

  return (
    <main className="mx-auto w-[min(480px,calc(100%-24px))] py-16">
      <section className="glass rounded-glass p-8">
        <h1 className="text-2xl font-bold">Choose a new password</h1>
        {!ready ? <p className="mt-4 text-mute">Open this page from the reset link in your email. <Link className="font-semibold text-brand" to="/forgot-password">Request a new link</Link></p> : (
          <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
            <Field label="New password" name="pw" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
            <Field label="Confirm new password" name="pw2" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
            <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Saving…' : 'Save password'}</button>
          </form>
        )}
        {err && <p role="alert" className="mt-4 text-sm text-crit">{err}</p>}
      </section>
    </main>
  )
}
