import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

type Summary = Record<string, number | Record<string, number>>
const iso = (d: Date) => d.toISOString().slice(0, 10)

export default function AnalyticsPage() {
  const [from, setFrom] = useState(iso(new Date(Date.now() - 30 * 864e5)))
  const [to, setTo] = useState(iso(new Date()))
  const [s, setS] = useState<Summary | null>(null)
  type Series = { daily_appointments: { day: string; count: number }[]; doctor_utilisation: { doctor: string; total: number; completed: number }[]; avg_wait_minutes: { day: string; minutes: number }[] }
  const [ser, setSer] = useState<Series | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    void (async () => {
      const { data, error } = await supabase.rpc('analytics_summary', { p_from: from, p_to: to })
      if (error) setErr(error.message)
      else { setErr(''); setS(data as Summary) }
      const r = await supabase.rpc('analytics_series', { p_from: from, p_to: to })
      if (!r.error) setSer(r.data as Series)
    })()
  }, [from, to])
  const rows = s ? Object.entries(s).flatMap(([k, v]) => typeof v === 'object' ? Object.entries(v).map(([a, b]) => [`${k}: ${a}`, b] as const) : [[k, v] as const]) : []
  const exportCsv = () => {
    const csv = ['metric,value', ...rows.map(([k, v]) => `"${k}",${v}`)].join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
    a.download = `lifecare-report-${from}-to-${to}.csv`
    a.click()
  }
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4">
      <h1 className="text-2xl font-semibold">Analytics</h1>
      <div className="flex flex-wrap gap-2">
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From" className="rounded border bg-transparent p-1" />
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To" className="rounded border bg-transparent p-1" />
        <button onClick={exportCsv} disabled={!s} className="rounded border p-1">Export CSV</button>
      </div>
      <p role="alert">{err}</p>
      {!s && !err && <p>Loading…</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {rows.map(([k, v]) => <div key={k} className="rounded-xl border p-3"><p className="text-sm">{k.replace(/_/g, ' ')}</p><p className="text-2xl font-semibold">{v}</p></div>)}
      </div>
      {ser && (
        <>
          <Bars title="Appointments per day" rows={ser.daily_appointments.map((x) => ({ label: x.day, value: x.count }))} />
          <Bars title="Doctor workload (appointments, completed in brackets)" rows={ser.doctor_utilisation.map((x) => ({ label: `${x.doctor} (${x.completed})`, value: x.total }))} />
          <Bars title="Average queue wait before being called (minutes)" rows={ser.avg_wait_minutes.map((x) => ({ label: x.day, value: x.minutes }))} />
        </>
      )}
    </main>
  )
}

function Bars({ title, rows }: { title: string; rows: { label: string; value: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  return (
    <section className="space-y-1">
      <h2 className="text-xl">{title}</h2>
      {rows.length === 0 && <p>No data for this period.</p>}
      {rows.map((r) => (
        <div key={r.label} className="flex items-center gap-2 text-sm">
          <span className="w-40 shrink-0 truncate">{r.label}</span>
          <div className="h-4 rounded bg-sky-600" style={{ width: `${(r.value / max) * 60}%` }} />
          <span>{r.value}</span>
        </div>
      ))}
    </section>
  )
}
