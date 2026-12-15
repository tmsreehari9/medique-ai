import { useCallback, useEffect, useState } from 'react'
import { Users } from 'lucide-react'
import { supabase } from '@/lib/supabase'

interface PatRow {
  id: string; patient_code: string; full_name: string; email: string | null; mobile: string | null
  account_status: string; created_at: string; last_sign_in_at: string | null; appointment_count: number
}

export default function AdminPatients() {
  const [rows, setRows] = useState<PatRow[]>([])
  const [q, setQ] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [msg, setMsg] = useState<string | null>(null)

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('admin_list_patients')
    if (error) { setMsg('Could not load patients.'); return }
    setRows((data as PatRow[]) ?? [])
  }, [])
  useEffect(() => { void load() }, [load])

  const setStatus = async (id: string, st: 'active' | 'deactivated' | 'deleted_pending') => {
    const { error } = await supabase.rpc('admin_set_patient_status', { p_patient: id, p_status: st })
    setMsg(error ? 'Could not update patient status.' : `Patient account marked ${st}.`)
    void load()
  }

  const shown = rows.filter((r) => {
    if (statusFilter !== 'all' && r.account_status !== statusFilter) return false
    const s = q.trim().toLowerCase()
    if (!s) return true
    return r.full_name.toLowerCase().includes(s) || r.patient_code.toLowerCase().includes(s) || (r.email ?? '').toLowerCase().includes(s) || (r.mobile ?? '').includes(s)
  })

  return (
    <section className="glass rounded-glass p-6" aria-labelledby="pat-h">
      <h1 id="pat-h" className="flex items-center gap-2 text-3xl font-bold"><Users aria-hidden /> Patient accounts</h1>
      {msg && <p role="status" className="mt-3 text-sm text-brand">{msg}</p>}
      <div className="mt-4 flex flex-wrap gap-3">
        <input className="field max-w-sm" placeholder="Search name, ID, email, or phone…" aria-label="Search patients" value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Filter status" className="field max-w-[180px]" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="deactivated">Deactivated</option>
          <option value="deleted_pending">Deletion requested</option>
        </select>
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead><tr className="border-b border-mute/20 text-mute"><th className="py-2 pr-3">ID</th><th className="py-2 pr-3">Name</th><th className="py-2 pr-3">Email</th><th className="py-2 pr-3">Appts</th><th className="py-2 pr-3">Status</th><th className="py-2 pr-3">Actions</th></tr></thead>
          <tbody>
            {shown.map((p) => (
              <tr key={p.id} className="border-b border-mute/10">
                <td className="py-2 pr-3 font-mono text-xs">{p.patient_code}</td>
                <td className="py-2 pr-3 font-medium">{p.full_name}</td>
                <td className="py-2 pr-3 text-mute">{p.email ?? '–'}</td>
                <td className="py-2 pr-3">{p.appointment_count}</td>
                <td className="py-2 pr-3">{p.account_status}</td>
                <td className="py-2 pr-3">
                  <div className="flex flex-wrap gap-1">
                    {p.account_status !== 'active' && <button className="btn btn-glass !min-h-[32px] text-xs" onClick={() => void setStatus(p.id, 'active')}>Restore</button>}
                    {p.account_status === 'active' && <button className="btn btn-glass !min-h-[32px] text-xs" onClick={() => void setStatus(p.id, 'deactivated')}>Deactivate</button>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
