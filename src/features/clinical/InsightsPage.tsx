import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '@/lib/supabase'

type Peak = { enough_data: boolean; appointments_used: number; hours?: { hour: number; count: number }[] }
type Risk = { enough_data: boolean; past_appointments: number; no_shows?: number; risk?: string }

export default function InsightsPage() {
  const [peak, setPeak] = useState<Peak | null>(null)
  const [risk, setRisk] = useState<Risk | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    void (async () => {
      const { data, error } = await supabase.rpc('peak_hours')
      if (error) setErr(error.message)
      else setPeak(data as Peak)
    })()
  }, [])
  const lookup = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const { data, error } = await supabase.rpc('no_show_risk', { p_patient_code: new FormData(e.currentTarget).get('code') })
    setErr(error ? error.message : '')
    setRisk(error ? null : (data as Risk))
  }
  const max = Math.max(1, ...(peak?.hours ?? []).map((h) => h.count))
  return (
    <main className="mx-auto max-w-2xl space-y-6 p-4">
      <h1 className="text-2xl font-semibold">Insights</h1>
      <p className="text-sm">Statistical estimates from past appointments, for planning only. They never decide care, triage or priority.</p>
      <p role="alert">{err}</p>
      <section className="space-y-2">
        <h2 className="text-xl">Busy hours (last 90 days)</h2>
        {peak && !peak.enough_data && <p>Not enough data yet ({peak.appointments_used} appointments; at least 20 needed).</p>}
        {peak?.hours?.map((h) => (
          <div key={h.hour} className="flex items-center gap-2">
            <span className="w-14">{String(h.hour).padStart(2, '0')}:00</span>
            <div className="h-4 rounded bg-sky-600" style={{ width: `${(h.count / max) * 100}%` }} />
            <span>{h.count}</span>
          </div>
        ))}
      </section>
      <section className="space-y-2">
        <h2 className="text-xl">No-show history</h2>
        <form onSubmit={lookup} className="flex gap-2"><input name="code" required placeholder="Patient ID" className="rounded border bg-transparent p-1" /><button className="rounded border p-1">Check</button></form>
        {risk && !risk.enough_data && <p>Not enough history ({risk.past_appointments} past appointments; at least 5 needed).</p>}
        {risk?.enough_data && <p>{risk.no_shows} no-shows in {risk.past_appointments} past appointments: {risk.risk} risk. Do not refuse or delay care because of this.</p>}
      </section>
    </main>
  )
}
