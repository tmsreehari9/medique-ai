import { useEffect, useState } from 'react'
import { supabase, isSupabaseConfigured } from '@/lib/supabase'
import type { Department } from '@/types'

export default function DepartmentGrid({ limit }: { limit?: number }) {
  const [rows, setRows] = useState<Department[] | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [q, setQ] = useState('')

  useEffect(() => {
    if (!isSupabaseConfigured) { setRows([]); return }
    supabase.from('departments').select('id,name,slug,description,consultation_fee').eq('is_active', true).order('name')
      .then(({ data, error }) => { if (error) setErr('Departments could not be loaded. Please try again.'); setRows((data as Department[]) ?? []) })
  }, [])

  if (err) return <p role="alert" className="mt-6 text-crit">{err}</p>
  if (!rows) return <p role="status" className="mt-6 text-mute">Loading departments…</p>
  const shown = rows.filter((d) => d.name.toLowerCase().includes(q.toLowerCase())).slice(0, limit ?? rows.length)
  if (!rows.length) return <p className="glass mt-6 rounded-glass p-6 text-mute">No departments yet. An administrator can add them, or run supabase/seed.sql for demonstration data.</p>

  return (
    <>
      {!limit && <input className="field mt-6 max-w-sm" placeholder="Search departments" aria-label="Search departments" value={q} onChange={(e) => setQ(e.target.value)} />}
      <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {shown.map((d) => (
          <li key={d.id} className="glass group rounded-glass p-5 transition-transform duration-300 hover:-translate-y-1">
            <h3 className="text-lg font-bold">{d.name}</h3>
            <p className="mt-1 text-sm text-mute">{d.description}</p>
            {Number(d.consultation_fee) > 0 && <p className="mt-3 text-sm font-semibold text-brand">Consultation ₹{Number(d.consultation_fee).toFixed(0)}</p>}
          </li>
        ))}
      </ul>
      {!shown.length && <p className="mt-6 text-mute">No department matches “{q}”.</p>}
    </>
  )
}
