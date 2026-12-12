import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '@/lib/supabase'

type Er = { id: string; patient_name: string; complaint: string; triage: string; status: string }
type Amb = { id: string; vehicle_no: string; driver: string; status: string }
type Unit = { id: string; blood_group: string; component: string; expiry: string }
const groups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
const c = 'rounded border bg-transparent p-1'

export default function OperationsPage() {
  const [er, setEr] = useState<Er[]>([])
  const [amb, setAmb] = useState<Amb[]>([])
  const [blood, setBlood] = useState<Unit[]>([])
  const [msg, setMsg] = useState('')
  const load = async () => {
    const [a, b, d] = await Promise.all([
      supabase.from('emergency_visits').select('*').neq('status', 'discharged').order('arrived_at'),
      supabase.from('ambulances').select('*').order('vehicle_no'),
      supabase.from('blood_units').select('id,blood_group,component,expiry').eq('status', 'available').gt('expiry', new Date().toISOString().slice(0, 10)).order('expiry'),
    ])
    setEr((a.data ?? []) as Er[]); setAmb((b.data ?? []) as Amb[]); setBlood((d.data ?? []) as Unit[])
  }
  useEffect(() => { void load() }, [])
  const rpc = (fn: string, args: Record<string, unknown>) => async (e?: FormEvent<HTMLFormElement>) => {
    e?.preventDefault()
    const { error } = await supabase.rpc(fn, args)
    setMsg(error ? error.message : 'Saved')
    await load()
  }
  const fd = (e: FormEvent<HTMLFormElement>) => Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
  return (
    <main className="mx-auto max-w-3xl space-y-6 p-4">
      <h1 className="text-2xl font-semibold">Emergency, ambulance and blood bank</h1>
      <p className="text-sm">Triage is a clinician's decision. This screen only records it and does not replace emergency assessment.</p>
      <p role="status">{msg}</p>
      <section className="space-y-2">
        <h2 className="text-xl">Emergency</h2>
        <form onSubmit={(e) => { const f = fd(e); void rpc('er_step', { p_name: f.name, p_complaint: f.complaint })(e) }} className="flex gap-2">
          <input name="name" required placeholder="Patient name" className={c} /><input name="complaint" required placeholder="Complaint" className={`${c} flex-1`} /><button className={c}>Register</button>
        </form>
        {er.length === 0 && <p>No active emergency patients.</p>}
        {er.map((v) => (
          <form key={v.id} onSubmit={(e) => { const f = fd(e); void rpc('er_step', { p_id: v.id, p_triage: f.triage, p_status: f.status })(e) }} className="flex flex-wrap items-center gap-2 rounded-xl border p-2">
            <span>{v.patient_name}: {v.complaint}</span>
            <select name="triage" defaultValue={v.triage} className={c}>{['untriaged', 'red', 'orange', 'yellow', 'green'].map((t) => <option key={t}>{t}</option>)}</select>
            <select name="status" defaultValue={v.status} className={c}>{['waiting', 'in_treatment', 'transferred', 'discharged'].map((t) => <option key={t}>{t}</option>)}</select>
            <button className={c}>Update</button>
          </form>
        ))}
      </section>
      <section className="space-y-2">
        <h2 className="text-xl">Ambulances</h2>
        {amb.length === 0 && <p>No ambulances recorded. Add them in Supabase (ambulances table).</p>}
        {amb.map((a) => (
          <form key={a.id} onSubmit={(e) => { const f = fd(e); void rpc('ambulance_step', { p_id: a.id, p_destination: f.dest ?? null })(e) }} className="flex gap-2 rounded-xl border p-2">
            <span>{a.vehicle_no} ({a.driver}): {a.status}</span>
            {a.status === 'available' && <input name="dest" required placeholder="Destination" className={c} />}
            {a.status !== 'maintenance' && <button className={c}>{a.status === 'available' ? 'Dispatch' : 'Mark returned'}</button>}
          </form>
        ))}
      </section>
      <section className="space-y-2">
        <h2 className="text-xl">Blood bank</h2>
        <form onSubmit={(e) => { const f = fd(e); void rpc('blood_step', { p_action: 'add', p_group: f.group, p_component: f.component, p_expiry: f.expiry })(e) }} className="flex flex-wrap gap-2">
          <select name="group" className={c}>{groups.map((g) => <option key={g}>{g}</option>)}</select>
          <select name="component" className={c}>{['whole_blood', 'red_cells', 'plasma', 'platelets'].map((g) => <option key={g}>{g}</option>)}</select>
          <input name="expiry" type="date" required aria-label="Expiry" className={c} /><button className={c}>Add unit</button>
        </form>
        <p>{groups.map((g) => `${g}: ${blood.filter((u) => u.blood_group === g).length}`).join('  ')}</p>
        {blood.map((u) => <div key={u.id} className="flex gap-2"><span>{u.blood_group} {u.component}, expires {u.expiry}</span><button className={c} onClick={() => void rpc('blood_step', { p_action: 'issue', p_unit: u.id })()}>Issue</button></div>)}
      </section>
    </main>
  )
}
