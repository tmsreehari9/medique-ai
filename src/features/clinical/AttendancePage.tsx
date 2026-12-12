import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/features/authentication/AuthProvider'

type Rec = { check_in: string; check_out: string | null }
type Row = Rec & { full_name: string }
type Shift = { shift_date: string; kind: string }
const t = (s: string | null) => (s ? new Date(s).toLocaleTimeString() : 'still on duty')

export default function AttendancePage() {
  const { roles } = useAuth()
  const isHr = roles.includes('hr_manager') || roles.includes('super_admin')
  const [mine, setMine] = useState<Rec[]>([])
  const [shifts, setShifts] = useState<Shift[]>([])
  const [today, setToday] = useState<Row[]>([])
  const [msg, setMsg] = useState('')
  const load = async () => {
    const a = await supabase.from('staff_attendance').select('check_in,check_out').order('check_in', { ascending: false }).limit(10)
    const s = await supabase.from('staff_shifts').select('shift_date,kind').gte('shift_date', new Date().toISOString().slice(0, 10)).order('shift_date').limit(14)
    setMine((a.data ?? []) as Rec[]); setShifts((s.data ?? []) as Shift[])
    if (isHr) { const r = await supabase.rpc('attendance_today'); setToday((r.data ?? []) as Row[]) }
  }
  useEffect(() => { void load() }, [isHr])
  const toggle = async () => {
    const { data, error } = await supabase.rpc('attendance_toggle')
    setMsg(error ? error.message : data === 'checked_in' ? 'Checked in' : 'Checked out')
    await load()
  }
  const assign = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const { error } = await supabase.rpc('assign_shift', { p_email: f.get('email'), p_date: f.get('date'), p_kind: f.get('kind') })
    setMsg(error ? error.message : 'Shift saved')
  }
  const c = 'rounded border bg-transparent p-1'
  const open = mine[0] && !mine[0].check_out
  return (
    <main className="mx-auto max-w-2xl space-y-5 p-4">
      <h1 className="text-2xl font-semibold">Attendance and shifts</h1>
      <p role="status">{msg}</p>
      <button onClick={() => void toggle()} className={c}>{open ? 'Check out' : 'Check in'}</button>
      <section><h2 className="text-xl">My recent attendance</h2>
        {mine.length === 0 && <p>No records yet.</p>}
        {mine.map((m) => <p key={m.check_in}>{new Date(m.check_in).toLocaleDateString()}: in {t(m.check_in)}, out {t(m.check_out)}</p>)}</section>
      <section><h2 className="text-xl">My upcoming shifts</h2>
        {shifts.length === 0 && <p>No shifts assigned.</p>}
        {shifts.map((s) => <p key={s.shift_date}>{s.shift_date}: {s.kind}</p>)}</section>
      {isHr && (
        <section className="space-y-2"><h2 className="text-xl">HR</h2>
          <form onSubmit={assign} className="flex flex-wrap gap-2">
            <input name="email" type="email" required placeholder="Staff email" className={c} /><input name="date" type="date" required className={c} aria-label="Date" />
            <select name="kind" className={c}><option>morning</option><option>evening</option><option>night</option></select><button className={c}>Assign shift</button>
          </form>
          <h3 className="font-medium">Today</h3>
          {today.length === 0 && <p>No attendance today.</p>}
          {today.map((r) => <p key={r.check_in + r.full_name}>{r.full_name}: in {t(r.check_in)}, out {t(r.check_out)}</p>)}
        </section>
      )}
    </main>
  )
}
