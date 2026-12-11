import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase, isSupabaseConfigured } from '@/lib/supabase'
import { Field } from '@/components/ui/Field'
import { registerSchema, type RegisterInput } from './schemas'

type Errors = Partial<Record<keyof RegisterInput, string>>
const blank: RegisterInput = { full_name: '', date_of_birth: '', gender: 'undisclosed', email: '', mobile: '', address: '',
  emergency_contact_name: '', emergency_contact_phone: '', password: '', confirm: '' }

export default function RegisterPage() {
  const nav = useNavigate()
  const [v, setV] = useState<RegisterInput>(blank)
  const [errors, setErrors] = useState<Errors>({})
  const [step, setStep] = useState<'form' | 'verify'>('form')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null)
  const [wait, setWait] = useState(0)
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t) }, [wait])

  const set = (k: keyof RegisterInput) => (e: { target: { value: string } }) => setV({ ...v, [k]: e.target.value })

  async function submit(e: FormEvent) {
    e.preventDefault()
    const parsed = registerSchema.safeParse(v)
    if (!parsed.success) {
      const next: Errors = {}
      for (const i of parsed.error.issues) { const k = i.path[0] as keyof RegisterInput; next[k] ??= i.message }
      return setErrors(next)
    }
    setErrors({}); setBusy(true); setMsg(null)
    const { password, confirm: _c, ...profile } = parsed.data
    const { email, ...meta } = profile
    const { error } = await supabase.auth.signUp({ email, password, options: { data: meta, emailRedirectTo: `${location.origin}/login` } })
    setBusy(false)
    if (error) return setMsg({ kind: 'err', text: /rate/i.test(error.message) ? 'Too many attempts. Please wait a few minutes.' : 'We could not create your account. If you already registered, sign in instead.' })
    setStep('verify'); setWait(60)
    setMsg({ kind: 'ok', text: `We sent a 6-digit code to ${email}. Enter it to confirm your email.` })
  }

  async function verify(e: FormEvent) {
    e.preventDefault()
    if (!/^\d{6}$/.test(code)) return setMsg({ kind: 'err', text: 'Enter the 6-digit code.' })
    setBusy(true); setMsg(null)
    const { error } = await supabase.auth.verifyOtp({ email: v.email.trim().toLowerCase(), token: code, type: 'signup' })
    if (error) { setBusy(false); return setMsg({ kind: 'err', text: 'That code is incorrect or has expired. Request a new one.' }) }
    nav('/portal', { replace: true })
  }

  async function resend() {
    setBusy(true)
    const { error } = await supabase.auth.resend({ type: 'signup', email: v.email.trim().toLowerCase() })
    setBusy(false)
    if (error) return setMsg({ kind: 'err', text: 'Could not resend yet. Try again shortly.' })
    setWait(60); setMsg({ kind: 'ok', text: 'A new code is on its way.' })
  }

  return (
    <main className="mx-auto w-[min(640px,calc(100%-24px))] py-14">
      <section className="glass rounded-glass p-8">
        <h1 className="text-3xl font-bold">{step === 'form' ? 'Create your patient account' : 'Confirm your email'}</h1>
        {!isSupabaseConfigured && <p role="alert" className="mt-3 rounded-pane bg-warn/15 p-3 text-sm">Supabase is not configured yet. See the README.</p>}
        {step === 'form' ? (
          <form onSubmit={submit} className="mt-6 grid gap-4 sm:grid-cols-2" noValidate>
            <div className="sm:col-span-2"><Field label="Full name" name="full_name" autoComplete="name" value={v.full_name} onChange={set('full_name')} error={errors.full_name} /></div>
            <Field label="Date of birth" name="date_of_birth" type="date" max={new Date().toISOString().slice(0, 10)} value={v.date_of_birth} onChange={set('date_of_birth')} error={errors.date_of_birth} />
            <Field label="Gender" name="gender" error={errors.gender}>
              <select id="gender" className="field" value={v.gender} onChange={set('gender')}>
                <option value="female">Female</option><option value="male">Male</option><option value="other">Other</option><option value="undisclosed">Prefer not to say</option>
              </select>
            </Field>
            <Field label="Email" name="email" type="email" autoComplete="email" value={v.email} onChange={set('email')} error={errors.email} />
            <Field label="Mobile number" name="mobile" type="tel" autoComplete="tel" placeholder="9847012345" value={v.mobile} onChange={set('mobile')} error={errors.mobile} />
            <div className="sm:col-span-2"><Field label="Address" name="address" autoComplete="street-address" value={v.address} onChange={set('address')} error={errors.address} /></div>
            <Field label="Emergency contact name" name="emergency_contact_name" value={v.emergency_contact_name} onChange={set('emergency_contact_name')} error={errors.emergency_contact_name} />
            <Field label="Emergency contact mobile" name="emergency_contact_phone" type="tel" value={v.emergency_contact_phone} onChange={set('emergency_contact_phone')} error={errors.emergency_contact_phone} />
            <Field label="Password" name="password" type="password" autoComplete="new-password" value={v.password} onChange={set('password')} error={errors.password} />
            <Field label="Confirm password" name="confirm" type="password" autoComplete="new-password" value={v.confirm} onChange={set('confirm')} error={errors.confirm} />
            <p className="text-sm text-mute sm:col-span-2">At least 10 characters with upper case, lower case and a number.</p>
            <button className="btn btn-primary sm:col-span-2" disabled={busy || !isSupabaseConfigured}>{busy ? 'Creating account…' : 'Create account'}</button>
            <p className="text-sm text-mute sm:col-span-2">Already registered? <Link className="font-semibold text-brand" to="/login">Sign in</Link></p>
          </form>
        ) : (
          <form onSubmit={verify} className="mt-6 space-y-4" noValidate>
            <Field label="6-digit code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
            <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Verifying…' : 'Verify email'}</button>
            <button type="button" className="btn btn-glass w-full" disabled={busy || wait > 0} onClick={resend}>{wait > 0 ? `Resend code in ${wait}s` : 'Resend code'}</button>
          </form>
        )}
        {msg && <p role={msg.kind === 'err' ? 'alert' : 'status'} className={`mt-4 text-sm ${msg.kind === 'err' ? 'text-crit' : 'text-ok'}`}>{msg.text}</p>}
      </section>
    </main>
  )
}
