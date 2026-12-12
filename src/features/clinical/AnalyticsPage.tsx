import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

type Summary = Record<string, number | Record<string, number>>
const iso = (d: Date) => d.toISOString().slice(0, 10)

export default function AnalyticsPage() {
  const [from, setFrom] = useState(iso(new Date(Date.now() - 30 * 864e5)))
  const [to, setTo] = useState(iso(new Date()))
  const [s, setS] = useState<Summary | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    void (async () => {
      const { data, error } = await supabase.rpc('analytics_summary', { p_from: from, p_to: to })
      if (error) setErr(error.message)
      else { setErr(''); setS(data as Summary) }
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
    </main>
  )
}
