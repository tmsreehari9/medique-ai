import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, isSupabaseConfigured } from '@/lib/supabase'

interface Doc { id: string; full_name: string; qualification: string | null; specialization: string | null; experience_years: number | null
  consultation_fee: number | null; biography: string | null; department_id: string; departments: { name: string; consultation_fee: number } | null }

export default function DoctorsPage() {
  const [docs, setDocs] = useState<Doc[] | null>(null); const [depts, setDepts] = useState<{ id: string; name: string }[]>([])
  const [dept, setDept] = useState(''); const [q, setQ] = useState(''); const [err, setErr] = useState<string | null>(null)
  useEffect(() => {
    if (!isSupabaseConfigured) { setDocs([]); return }
    supabase.from('doctors').select('id,full_name,qualification,specialization,experience_years,consultation_fee,biography,department_id,departments(name,consultation_fee)').eq('is_active', true).order('full_name')
      .then(({ data, error }) => { if (error) setErr('Doctors could not be loaded. Please try again.'); setDocs((data as unknown as Doc[]) ?? []) })
    supabase.from('departments').select('id,name').eq('is_active', true).order('name').then(({ data }) => setDepts(data ?? []))
  }, [])
  const shown = (docs ?? []).filter((d) => (!dept || d.department_id === dept) && d.full_name.toLowerCase().includes(q.toLowerCase()))
  return (
    <main className="mx-auto w-[min(1120px,calc(100%-24px))] py-14">
      <h1 className="text-4xl font-bold">Our doctors</h1>
      <div className="mt-6 flex flex-wrap gap-3">
        <input className="field max-w-xs" placeholder="Search by name" aria-label="Search doctors" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="field max-w-xs" aria-label="Filter by department" value={dept} onChange={(e) => setDept(e.target.value)}><option value="">All departments</option>{depts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
      </div>
      {err && <p role="alert" className="mt-6 text-crit">{err}</p>}
      {!docs ? <p role="status" className="mt-6 text-mute">Loading doctors…</p> : shown.length === 0 ? <p className="glass mt-6 rounded-glass p-6 text-mute">No doctors to show yet.</p> : (
        <ul className="mt-6 grid gap-4 md:grid-cols-2">{shown.map((d) => (
          <li key={d.id} className="glass rounded-glass p-6">
            <h2 className="text-xl font-bold">{d.full_name}</h2>
            <p className="text-sm text-mute">{[d.qualification, d.specialization, d.departments?.name].filter(Boolean).join(' · ')}</p>
            {d.experience_years != null && <p className="mt-2 text-sm">{d.experience_years} years of experience</p>}
            {d.biography && <p className="mt-2 text-sm text-mute">{d.biography}</p>}
            <p className="mt-3 font-semibold text-brand">Consultation ₹{Number(d.consultation_fee ?? d.departments?.consultation_fee ?? 0).toFixed(0)}</p>
            <Link className="btn btn-primary mt-4" to={`/book?doctor=${d.id}`}>Book appointment</Link>
          </li>))}</ul>)}
    </main>
  )
}
