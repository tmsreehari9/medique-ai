import { useCallback, useEffect, useState } from 'react'
import { Activity, RefreshCw } from 'lucide-react'
import { supabase } from '@/lib/supabase'

interface Stats {
  total_patients: number; active_patients: number; total_doctors: number; active_doctors: number
  total_departments: number; active_departments: number; today_appointments: number
  waiting_tokens: number; ongoing_consultations: number; completed_consultations: number
  cancelled_appointments: number; active_doctor_sessions: number; avg_wait_minutes: number
}
interface LiveQ {
  doctor_id: string; doctor_name: string; department: string; is_active: boolean
  has_portal_session: boolean; waiting_count: number; in_consultation_count: number; completed_count: number; now_serving: number | null
}

export default function AdminMonitor() {
  const [stats, setStats] = useState<Stats | null>(null)
  const [queues, setQueues] = useState<LiveQ[]>([])
  const [err, setErr] = useState<string | null>(null)

  const load = useCallback(async () => {
    const [s, q] = await Promise.all([supabase.rpc('admin_overview_stats'), supabase.rpc('admin_live_queues')])
    if (s.error || q.error) { setErr('Could not load live hospital overview.'); return }
    setErr(null)
    setStats(s.data as Stats)
    setQueues((q.data as LiveQ[]) ?? [])
  }, [])

  useEffect(() => {
    void load()
    const ch = supabase.channel('admin-monitor').on('postgres_changes', { event: '*', schema: 'public', table: 'queue_tokens' }, load).subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [load])

  const cards = stats ? [
    ['Patients (active / total)', `${stats.active_patients} / ${stats.total_patients}`],
    ['Doctors (active / total)', `${stats.active_doctors} / ${stats.total_doctors}`],
    ['Departments (active / total)', `${stats.active_departments} / ${stats.total_departments}`],
    ['Today appointments', String(stats.today_appointments)],
    ['Waiting patients', String(stats.waiting_tokens)],
    ['Ongoing consultations', String(stats.ongoing_consultations)],
    ['Completed today', String(stats.completed_consultations)],
    ['Cancelled today', String(stats.cancelled_appointments)],
    ['Avg wait (min)', String(stats.avg_wait_minutes)],
    ['Active doctor PIN sessions', String(stats.active_doctor_sessions)],
  ] : []

  return (
    <section className="glass rounded-glass p-6" aria-labelledby="mon-h">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 id="mon-h" className="flex items-center gap-2 text-3xl font-bold"><Activity aria-hidden /> Live hospital monitor</h1>
        <button type="button" onClick={() => void load()} className="btn btn-glass !min-h-[38px] text-sm"><RefreshCw size={16} aria-hidden /> Refresh</button>
      </div>
      {err && <p role="alert" className="mt-4 text-crit">{err}</p>}
      {stats && (
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {cards.map(([k, v]) => (
            <div key={k} className="rounded-pane border border-mute/20 p-4">
              <p className="text-xs text-mute">{k}</p>
              <p className="mt-1 font-display text-2xl font-bold text-brand">{v}</p>
            </div>
          ))}
        </div>
      )}
      <h2 className="mt-8 text-xl font-bold">Doctor queues today</h2>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead><tr className="border-b border-mute/20 text-mute"><th className="py-2 pr-3">Doctor</th><th className="py-2 pr-3">Department</th><th className="py-2 pr-3">Session</th><th className="py-2 pr-3">Serving</th><th className="py-2 pr-3">Waiting</th><th className="py-2 pr-3">Done</th></tr></thead>
          <tbody>
            {queues.map((q) => (
              <tr key={q.doctor_id} className="border-b border-mute/10">
                <td className="py-2 pr-3 font-medium">{q.doctor_name}</td>
                <td className="py-2 pr-3 text-mute">{q.department}</td>
                <td className="py-2 pr-3">{q.has_portal_session ? <span className="text-ok">Active PIN</span> : <span className="text-mute">{q.is_active ? 'Available' : 'Inactive'}</span>}</td>
                <td className="py-2 pr-3 font-semibold">{q.now_serving ? `#${q.now_serving}` : '–'}</td>
                <td className="py-2 pr-3">{q.waiting_count}</td>
                <td className="py-2 pr-3">{q.completed_count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
