import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '@/lib/supabase'

type D = { id: string; full_name: string; specialization: string }

export default function DoctorSelectPage() {
  const nav = useNavigate()
  const [docs, setDocs] = useState<D[]>([])
  const [pick, setPick] = useState<D | null>(null)
  const [msg, setMsg] = useState('')
  useEffect(() => {
    void supabase.rpc('doctor_portal_list').then(({ data, error }) => { if (error) setMsg(error.message); else setDocs(data as D[]) })
  }, [])
  const verify = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!pick) return
    const { error } = await supabase.rpc('start_doctor_session', { p_doctor: pick.id, p_pin: new FormData(e.currentTarget).get('pin') })
    if (error) setMsg(error.message)
    else nav('/doctor')
  }
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-4">
      <h1 className="text-2xl font-semibold">Select your name</h1>
      <p role="alert">{msg}</p>
      {!pick && (
        <ul className="grid gap-2 sm:grid-cols-2">
          {docs.map((d) => <li key={d.id}><button className="w-full rounded-xl border p-3 text-left" onClick={() => { setPick(d); setMsg('') }}>{d.full_name}<br /><span className="text-sm">{d.specialization}</span></button></li>)}
        </ul>
      )}
      {pick && (
        <form onSubmit={verify} className="space-y-2">
          <p>Enter the 6-digit PIN for {pick.full_name}</p>
          <input name="pin" type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required autoFocus aria-label="PIN" className="rounded border bg-transparent p-2" />
          <div className="flex gap-2"><button className="rounded border p-2">Verify</button><button type="button" className="rounded border p-2" onClick={() => setPick(null)}>Back</button></div>
        </form>
      )}
    </main>
  )
}
