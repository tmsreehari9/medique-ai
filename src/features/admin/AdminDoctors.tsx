import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase } from '@/lib/supabase'
import { WEEKDAYS } from '@/lib/slug'
import { Field } from '@/components/ui/Field'

interface Doc {
  id: string; doctor_code: string; full_name: string; department_id: string; qualification: string | null; specialization: string | null
  experience_years: number | null; consultation_fee: number | null; biography: string | null; is_active: boolean
  daily_capacity?: number; break_start?: string | null; break_end?: string | null; contact_phone?: string | null
  departments: { name: string } | null
}
interface Sched { id: string; weekday: number; start_time: string; end_time: string; slot_minutes: number }
interface Leave { id: string; start_date: string; end_date: string; reason: string | null }
interface Dept { id: string; name: string }
const blank = { full_name: '', department_id: '', qualification: '', specialization: '', experience_years: '', consultation_fee: '', biography: '', daily_capacity: '30', break_start: '', break_end: '', contact_phone: '' }

function SchedulePanel({ doctor }: { doctor: Doc }) {
  const [sch, setSch] = useState<Sched[]>([]); const [lv, setLv] = useState<Leave[]>([])
  const [s, setS] = useState({ weekday: '1', start: '09:00', end: '13:00', mins: '15' })
  const [l, setL] = useState({ start: '', end: '', reason: '' })
  const [err, setErr] = useState<string | null>(null)
  const load = useCallback(async () => {
    const [a, b] = await Promise.all([
      supabase.from('doctor_schedules').select('id,weekday,start_time,end_time,slot_minutes').eq('doctor_id', doctor.id).order('weekday').order('start_time'),
      supabase.from('doctor_leaves').select('id,start_date,end_date,reason').eq('doctor_id', doctor.id).order('start_date'),
    ]); setSch((a.data as Sched[]) ?? []); setLv((b.data as Leave[]) ?? [])
  }, [doctor.id])
  useEffect(() => { load() }, [load])

  async function addSched(e: FormEvent) {
    e.preventDefault()
    if (s.end <= s.start) return setErr('End time must be after start time.')
    const { error } = await supabase.from('doctor_schedules').insert({ doctor_id: doctor.id, weekday: Number(s.weekday), start_time: s.start, end_time: s.end, slot_minutes: Number(s.mins) })
    if (error) return setErr(error.code === '23P01' ? 'That overlaps an existing block on the same day.' : 'The schedule could not be saved.')
    setErr(null); load()
  }
  async function addLeave(e: FormEvent) {
    e.preventDefault()
    if (!l.start || !l.end || l.end < l.start) return setErr('Choose a valid leave period.')
    const { error } = await supabase.from('doctor_leaves').insert({ doctor_id: doctor.id, start_date: l.start, end_date: l.end, reason: l.reason || null })
    if (error) return setErr('The leave could not be saved.')
    setErr(null); setL({ start: '', end: '', reason: '' }); load()
  }
  const del = (table: 'doctor_schedules' | 'doctor_leaves', id: string) => async () => { await supabase.from(table).delete().eq('id', id); load() }

  return (
    <div className="mt-3 rounded-pane border border-mute/20 p-4">
      <h3 className="text-lg font-bold">Weekly schedule</h3>
      {sch.length === 0 ? <p className="mt-2 text-sm text-mute">No schedule yet. Patients cannot book this doctor until you add one.</p> :
        <ul className="mt-2 space-y-1 text-sm">{sch.map((x) => <li key={x.id} className="flex items-center justify-between gap-2"><span>{WEEKDAYS[x.weekday]} {x.start_time.slice(0, 5)} to {x.end_time.slice(0, 5)}, {x.slot_minutes}-minute slots</span><button className="btn btn-glass !min-h-[36px]" onClick={del('doctor_schedules', x.id)}>Remove</button></li>)}</ul>}
      <form onSubmit={addSched} className="mt-3 grid gap-3 sm:grid-cols-5" noValidate>
        <select aria-label="Weekday" className="field" value={s.weekday} onChange={(e) => setS({ ...s, weekday: e.target.value })}>{WEEKDAYS.map((w, i) => <option key={w} value={i}>{w}</option>)}</select>
        <input aria-label="Start time" type="time" className="field" value={s.start} onChange={(e) => setS({ ...s, start: e.target.value })} />
        <input aria-label="End time" type="time" className="field" value={s.end} onChange={(e) => setS({ ...s, end: e.target.value })} />
        <select aria-label="Slot length" className="field" value={s.mins} onChange={(e) => setS({ ...s, mins: e.target.value })}>{[10, 15, 20, 30].map((m) => <option key={m} value={m}>{m} min</option>)}</select>
        <button className="btn btn-primary">Add block</button>
      </form>
      <h3 className="mt-6 text-lg font-bold">Leave</h3>
      {lv.length === 0 ? <p className="mt-2 text-sm text-mute">No leave scheduled.</p> :
        <ul className="mt-2 space-y-1 text-sm">{lv.map((x) => <li key={x.id} className="flex items-center justify-between gap-2"><span>{x.start_date} to {x.end_date}{x.reason ? `, ${x.reason}` : ''}</span><button className="btn btn-glass !min-h-[36px]" onClick={del('doctor_leaves', x.id)}>Remove</button></li>)}</ul>}
      <form onSubmit={addLeave} className="mt-3 grid gap-3 sm:grid-cols-4" noValidate>
        <input aria-label="Leave from" type="date" className="field" value={l.start} onChange={(e) => setL({ ...l, start: e.target.value })} />
        <input aria-label="Leave to" type="date" className="field" value={l.end} onChange={(e) => setL({ ...l, end: e.target.value })} />
        <input aria-label="Reason" placeholder="Reason (optional)" className="field" value={l.reason} onChange={(e) => setL({ ...l, reason: e.target.value })} />
        <button className="btn btn-primary">Add leave</button>
      </form>
      {err && <p role="alert" className="mt-3 text-sm text-crit">{err}</p>}
    </div>
  )
}

export default function AdminDoctors() {
  const [docs, setDocs] = useState<Doc[]>([]); const [depts, setDepts] = useState<Dept[]>([])
  const [loading, setLoading] = useState(true); const [q, setQ] = useState('')
  const [editId, setEditId] = useState<string | 'new' | null>(null); const [f, setF] = useState(blank)
  const [open, setOpen] = useState<string | null>(null)
  const [pinDoc, setPinDoc] = useState<string | null>(null); const [pinVal, setPinVal] = useState('')
  const [err, setErr] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null)

  const load = useCallback(async () => {
    const [d, p] = await Promise.all([
      supabase.from('doctors').select('*,departments(name)').order('full_name'),
      supabase.from('departments').select('id,name').eq('is_active', true).order('name'),
    ])
    if (d.error) setErr('Doctors could not be loaded.')
    setDocs((d.data as unknown as Doc[]) ?? []); setDepts((p.data as Dept[]) ?? []); setLoading(false)
  }, [])
  useEffect(() => { load() }, [load])

  function edit(d: Doc | null) {
    setErr(null); setOk(null); setEditId(d ? d.id : 'new')
    setF(d ? { full_name: d.full_name, department_id: d.department_id, qualification: d.qualification ?? '', specialization: d.specialization ?? '',
      experience_years: d.experience_years?.toString() ?? '', consultation_fee: d.consultation_fee?.toString() ?? '', biography: d.biography ?? '',
      daily_capacity: d.daily_capacity?.toString() ?? '30', break_start: d.break_start?.slice(0, 5) ?? '', break_end: d.break_end?.slice(0, 5) ?? '', contact_phone: d.contact_phone ?? '' } : blank)
  }
  async function save(e: FormEvent) {
    e.preventDefault()
    if (f.full_name.trim().length < 2) return setErr('Enter the doctor’s name.')
    if (!f.department_id) return setErr('Choose a department.')
    const exp = f.experience_years === '' ? null : Number(f.experience_years)
    const fee = f.consultation_fee === '' ? null : Number(f.consultation_fee)
    const cap = f.daily_capacity === '' ? 30 : Number(f.daily_capacity)
    if ((exp !== null && (!Number.isInteger(exp) || exp < 0)) || (fee !== null && (!(fee >= 0))) || !Number.isInteger(cap) || cap < 1) return setErr('Check experience, fee, and daily capacity.')
    const body = { full_name: f.full_name.trim(), department_id: f.department_id, qualification: f.qualification || null, specialization: f.specialization || null,
      experience_years: exp, consultation_fee: fee, biography: f.biography || null, daily_capacity: cap,
      break_start: f.break_start || null, break_end: f.break_end || null, contact_phone: f.contact_phone || null }
    const { error } = editId === 'new' ? await supabase.from('doctors').insert(body) : await supabase.from('doctors').update(body).eq('id', editId!)
    if (error) return setErr('The doctor could not be saved.')
    setErr(null); setOk(editId === 'new' ? 'Doctor added' : 'Doctor saved'); setEditId(null); load()
  }
  async function toggle(d: Doc) {
    const { error } = await supabase.from('doctors').update({ is_active: !d.is_active }).eq('id', d.id)
    if (error) return setErr('Status could not be changed.'); setOk(d.is_active ? 'Doctor deactivated' : 'Doctor activated'); load()
  }
  async function savePin(e: FormEvent) {
    e.preventDefault()
    if (!pinDoc || !/^\d{6}$/.test(pinVal)) return setErr('PIN must be exactly 6 digits.')
    const { error } = await supabase.rpc('set_doctor_pin', { p_doctor: pinDoc, p_pin: pinVal })
    if (error) return setErr(error.message)
    setErr(null); setOk('Doctor 6-digit PIN updated.'); setPinDoc(null); setPinVal('')
  }
  const shown = docs.filter((d) => d.full_name.toLowerCase().includes(q.toLowerCase()) || (d.departments?.name ?? '').toLowerCase().includes(q.toLowerCase()))

  return (
    <section className="glass rounded-glass p-6" aria-labelledby="dh">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 id="dh" className="text-3xl font-bold">Doctors and schedules</h1><button className="btn btn-primary" onClick={() => edit(null)}>Add doctor</button></div>
      {err && <p role="alert" className="mt-4 text-crit">{err}</p>}{ok && <p role="status" className="mt-4 text-ok">{ok}</p>}
      {editId && (
        <form onSubmit={save} className="mt-6 grid gap-4 rounded-pane border border-mute/20 p-4 sm:grid-cols-2" noValidate>
          <Field label="Full name" name="fn" value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} />
          <Field label="Department" name="dp"><select id="dp" className="field" value={f.department_id} onChange={(e) => setF({ ...f, department_id: e.target.value })}><option value="">Choose…</option>{depts.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></Field>
          <Field label="Qualification" name="ql" value={f.qualification} onChange={(e) => setF({ ...f, qualification: e.target.value })} />
          <Field label="Specialization" name="sp" value={f.specialization} onChange={(e) => setF({ ...f, specialization: e.target.value })} />
          <Field label="Experience (years)" name="ex" type="number" min="0" value={f.experience_years} onChange={(e) => setF({ ...f, experience_years: e.target.value })} />
          <Field label="Consultation fee (₹), blank uses the department fee" name="fe" type="number" min="0" value={f.consultation_fee} onChange={(e) => setF({ ...f, consultation_fee: e.target.value })} />
          <Field label="Daily patient capacity" name="cap" type="number" min="1" max="200" value={f.daily_capacity} onChange={(e) => setF({ ...f, daily_capacity: e.target.value })} />
          <Field label="Contact phone" name="ph" value={f.contact_phone} onChange={(e) => setF({ ...f, contact_phone: e.target.value })} />
          <Field label="Break start" name="bs" type="time" value={f.break_start} onChange={(e) => setF({ ...f, break_start: e.target.value })} />
          <Field label="Break end" name="be" type="time" value={f.break_end} onChange={(e) => setF({ ...f, break_end: e.target.value })} />
          <div className="sm:col-span-2"><Field label="Biography" name="bio" value={f.biography} onChange={(e) => setF({ ...f, biography: e.target.value })} /></div>
          <div className="flex gap-2 sm:col-span-2"><button className="btn btn-primary">Save doctor</button><button type="button" className="btn btn-glass" onClick={() => setEditId(null)}>Cancel</button></div>
        </form>)}
      <input className="field mt-6 max-w-sm" placeholder="Search by name or department" aria-label="Search doctors" value={q} onChange={(e) => setQ(e.target.value)} />
      {loading ? <p role="status" className="mt-6 text-mute">Loading…</p> : shown.length === 0 ? <p className="mt-6 text-mute">No doctors yet. Add the first doctor, then set a weekly schedule so patients can book.</p> : (
        <ul className="mt-4 space-y-3">{shown.map((d) => (
          <li key={d.id} className="rounded-pane border border-mute/20 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><p className="font-semibold">{d.full_name} <span className="text-sm font-normal text-mute">{d.doctor_code}</span></p><p className="text-sm text-mute">{d.departments?.name} · {d.is_active ? 'Active' : 'Inactive'}</p></div>
              <div className="flex flex-wrap gap-2">
                <button className="btn btn-glass !min-h-[40px]" onClick={() => setOpen(open === d.id ? null : d.id)} aria-expanded={open === d.id}>Schedule</button>
                <button className="btn btn-glass !min-h-[40px]" onClick={() => { setPinDoc(pinDoc === d.id ? null : d.id); setPinVal('') }}>Set PIN</button>
                <button className="btn btn-glass !min-h-[40px]" onClick={() => edit(d)}>Edit</button>
                <button className="btn btn-glass !min-h-[40px]" onClick={() => toggle(d)}>{d.is_active ? 'Deactivate' : 'Activate'}</button>
              </div>
            </div>
            {pinDoc === d.id && (
              <form onSubmit={savePin} className="mt-3 flex flex-wrap items-center gap-2 rounded-pane border border-mute/20 p-3">
                <input className="field max-w-[160px]" inputMode="numeric" maxLength={6} placeholder="6-digit PIN" aria-label="6-digit PIN" value={pinVal} onChange={(e) => setPinVal(e.target.value.replace(/\D/g, ''))} />
                <button className="btn btn-primary !min-h-[38px] text-sm">Save PIN</button>
                <button type="button" className="btn btn-glass !min-h-[38px] text-sm" onClick={() => setPinDoc(null)}>Cancel</button>
              </form>
            )}
            {open === d.id && <SchedulePanel doctor={d} />}
          </li>))}</ul>)}
    </section>
  )
}
