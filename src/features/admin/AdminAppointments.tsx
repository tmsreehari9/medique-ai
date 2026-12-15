import { useCallback, useEffect, useState } from 'react'
import { CalendarCog } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { timeIST } from '@/lib/slug'

interface ApptRow {
  id: string; appointment_code: string; slot_start: string; status: string; reason: string | null
  patient_name: string; patient_code: string; doctor_id: string; doctor_name: string; department_name: string
}
interface DocOpt { id: string; full_name: string; departments: { name: string } | null }

export default function AdminAppointments() {
  const [rows, setRows] = useState<ApptRow[]>([])
  const [docs, setDocs] = useState<DocOpt[]>([])
  const [editId, setEditId] = useState<string | null>(null)
  const [pickDoc, setPickDoc] = useState('')
  const [pickStatus, setPickStatus] = useState('')
  const [note, setNote] = useState('')
  const [msg, setMsg] = useState<string | null>(null)

  const load = useCallback(async () => {
    const [a, d] = await Promise.all([
      supabase.rpc('admin_list_appointments'),
      supabase.from('doctors').select('id,full_name,departments(name)').eq('is_active', true).order('full_name'),
    ])
    setRows((a.data as ApptRow[]) ?? [])
    setDocs((d.data as unknown as DocOpt[]) ?? [])
  }, [])
  useEffect(() => { void load() }, [load])

  const saveOverride = async () => {
    if (!editId) return
    const { error } = await supabase.rpc('admin_override_appointment', {
      p_appointment: editId, p_doctor: pickDoc || null, p_status: pickStatus || null, p_note: note.trim() || null,
    })
    setMsg(error ? 'Could not update appointment.' : 'Appointment updated and logged.')
    setEditId(null); setNote('')
    void load()
  }

  return (
    <section className="glass rounded-glass p-6" aria-labelledby="apt-h">
      <h1 id="apt-h" className="flex items-center gap-2 text-3xl font-bold"><CalendarCog aria-hidden /> Appointments &amp; overrides</h1>
      {msg && <p role="status" className="mt-3 text-sm text-brand">{msg}</p>}
      <ul className="mt-4 space-y-3">
        {rows.map((a) => (
          <li key={a.id} className="rounded-pane border border-mute/20 p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold">{a.appointment_code} · {a.patient_name} ({a.patient_code})</p>
                <p className="text-mute">{a.doctor_name} ({a.department_name}) · {new Date(a.slot_start).toLocaleDateString('en-IN')} {timeIST(a.slot_start)} · <b>{a.status}</b></p>
                {a.reason && <p className="text-xs text-mute">Reason: {a.reason}</p>}
              </div>
              <button className="btn btn-glass !min-h-[36px] text-xs" onClick={() => { setEditId(a.id); setPickDoc(a.doctor_id); setPickStatus(a.status) }}>Reassign / Override</button>
            </div>
            {editId === a.id && (
              <div className="mt-3 grid gap-2 rounded-pane border border-mute/20 p-3 sm:grid-cols-4">
                <select aria-label="Doctor" className="field" value={pickDoc} onChange={(e) => setPickDoc(e.target.value)}>
                  {docs.map((d) => <option key={d.id} value={d.id}>{d.full_name} ({d.departments?.name})</option>)}
                </select>
                <select aria-label="Status" className="field" value={pickStatus} onChange={(e) => setPickStatus(e.target.value)}>
                  {['booked', 'confirmed', 'checked_in', 'in_consultation', 'completed', 'cancelled', 'no_show'].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <input className="field" placeholder="Audit note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
                <div className="flex gap-2">
                  <button className="btn btn-primary !min-h-[36px] text-xs" onClick={() => void saveOverride()}>Save</button>
                  <button className="btn btn-glass !min-h-[36px] text-xs" onClick={() => setEditId(null)}>Cancel</button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
