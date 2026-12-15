import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Bell, CalendarClock, Mic, ShieldAlert, UserRound } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { Field } from '@/components/ui/Field'
import PatientRecords from '@/features/clinical/PatientRecords'
import TokenCard from '@/features/queue/TokenCard'
import { mobile } from '@/features/authentication/schemas'
import VoiceConsultationAssistant from './VoiceConsultationAssistant'

interface Patient { id: string; patient_code: string; full_name: string; date_of_birth: string | null; gender: string | null; email: string | null
  mobile: string | null; address: string | null; emergency_contact_name: string | null; emergency_contact_phone: string | null }
interface Appt { id: string; appointment_code: string; slot_start: string; status: string; doctors: { full_name: string } | null; departments: { name: string } | null }
interface Allergy { id: string; allergen: string; reaction: string | null }

const fmt = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })
const PAGE = 5
const label: Record<string, string> = { booked: 'Booked', confirmed: 'Confirmed', checked_in: 'Checked in', in_consultation: 'In consultation', completed: 'Completed', cancelled: 'Cancelled', no_show: 'No-show' }

export default function PortalPage() {
  const [patient, setPatient] = useState<Patient | null>(null)
  const [appts, setAppts] = useState<Appt[]>([])
  const [allergies, setAllergies] = useState<Allergy[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [tab, setTab] = useState<'upcoming' | 'history'>('upcoming')
  const [page, setPage] = useState(0)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({ mobile: '', address: '', emergency_contact_name: '', emergency_contact_phone: '' })
  const [formErr, setFormErr] = useState<string | null>(null)
  const [voiceOpen, setVoiceOpen] = useState(false)
  const [delConfirm, setDelConfirm] = useState(false)

  const load = useCallback(async () => {
    setError(null)
    const { data: p, error: e1 } = await supabase.from('patients').select('*').maybeSingle()
    if (e1 || !p) { setError('We could not load your record. Try again shortly.'); setLoading(false); return }
    setPatient(p as Patient)
    setForm({ mobile: p.mobile ?? '', address: p.address ?? '', emergency_contact_name: p.emergency_contact_name ?? '', emergency_contact_phone: p.emergency_contact_phone ?? '' })
    const [a, al] = await Promise.all([
      supabase.from('appointments').select('id,appointment_code,slot_start,status,doctors(full_name),departments(name)').eq('patient_id', p.id).order('slot_start', { ascending: false }),
      supabase.from('patient_allergies').select('id,allergen,reaction').eq('patient_id', p.id),
    ])
    setAppts((a.data as unknown as Appt[]) ?? []); setAllergies((al.data as Allergy[]) ?? []); setLoading(false)
  }, [])
  useEffect(() => { load() }, [load])

  const now = Date.now()
  const upcoming = appts.filter((a) => new Date(a.slot_start).getTime() >= now && !['cancelled', 'completed', 'no_show'].includes(a.status)).reverse()
  const history = appts.filter((a) => !upcoming.includes(a))
  const list = tab === 'upcoming' ? upcoming : history
  const pages = Math.max(1, Math.ceil(list.length / PAGE))
  const shown = list.slice(page * PAGE, page * PAGE + PAGE)

  async function cancel(id: string) {
    const { error: e } = await supabase.rpc('cancel_appointment', { p_id: id })
    setConfirmId(null)
    if (e) return setError('That appointment can no longer be cancelled.')
    setNotice('Appointment cancelled'); load()
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!patient) return
    if (!mobile.safeParse(form.mobile).success || !mobile.safeParse(form.emergency_contact_phone).success) return setFormErr('Enter valid 10-digit mobile numbers.')
    if (form.address.trim().length < 5) return setFormErr('Enter your address.')
    const { error: e2 } = await supabase.from('patients').update(form).eq('id', patient.id)
    if (e2) return setFormErr('Your changes could not be saved.')
    setFormErr(null); setEditing(false); setNotice('Profile saved'); load()
  }

  async function requestDelete() {
    const { error: e } = await supabase.rpc('request_account_deletion')
    setDelConfirm(false)
    if (e) return setError('Could not submit deletion request.')
    setNotice('Account deletion request recorded. Clinical records remain protected under retention policy.')
    load()
  }

  if (loading) return <p role="status" className="p-10 text-mute">Loading your portal…</p>

  return (
    <main className="mx-auto w-[min(1120px,calc(100%-24px))] py-12">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold">Hello, {patient?.full_name.split(' ')[0] ?? 'there'}</h1>
          {patient && <p className="mt-1 text-mute">Patient ID <span className="font-semibold text-ink">{patient.patient_code}</span></p>}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => setVoiceOpen((v) => !v)} className="btn btn-primary !px-6 !py-3 text-base shadow-lg">
            <Mic size={20} aria-hidden /> START VOICE CONSULTATION
          </button>
          <Link to="/notifications" className="btn btn-glass"><Bell size={18} aria-hidden /> Notifications</Link>
        </div>
      </div>
      {voiceOpen && patient && <VoiceConsultationAssistant patient={patient} onClose={() => setVoiceOpen(false)} onBooked={load} />}
      <TokenCard />
      {error && <p role="alert" className="mt-4 rounded-pane bg-crit/10 p-3 text-crit">{error}</p>}
      {notice && <p role="status" className="mt-4 rounded-pane bg-ok/10 p-3 text-ok">{notice}</p>}

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <section className="glass rounded-glass p-6 lg:col-span-2" aria-labelledby="appts">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="appts" className="flex items-center gap-2 text-2xl font-bold"><CalendarClock aria-hidden /> Appointments</h2>
            <Link to="/book" className="btn btn-primary">Book appointment</Link>
          </div>
          <div role="tablist" className="mt-4 flex gap-2">
            {(['upcoming', 'history'] as const).map((t) => (
              <button key={t} role="tab" aria-selected={tab === t} className={`btn ${tab === t ? 'btn-primary' : 'btn-glass'} !min-h-[40px]`} onClick={() => { setTab(t); setPage(0) }}>
                {t === 'upcoming' ? `Upcoming (${upcoming.length})` : `History (${history.length})`}
              </button>
            ))}
          </div>
          {shown.length === 0 ? (
            <p className="mt-6 text-mute">{tab === 'upcoming' ? 'No upcoming appointments. Book one with a doctor of your choice.' : 'Your past appointments will appear here.'}</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {shown.map((a) => (
                <li key={a.id} className="rounded-pane border border-mute/20 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">{a.doctors?.full_name ?? 'Doctor'} · {a.departments?.name}</p>
                    <span className="rounded-full bg-sky/20 px-3 py-1 text-sm">{label[a.status] ?? a.status}</span>
                  </div>
                  <p className="text-sm text-mute">{fmt.format(new Date(a.slot_start))} · {a.appointment_code}</p>
                  {tab === 'upcoming' && ['booked', 'confirmed'].includes(a.status) && (
                    confirmId === a.id ? (
                      <div className="mt-3 flex flex-wrap items-center gap-2" role="alertdialog" aria-label="Confirm cancellation">
                        <span className="text-sm">Cancel this appointment?</span>
                        <button className="btn btn-primary !min-h-[40px]" onClick={() => cancel(a.id)}>Yes, cancel</button>
                        <button className="btn btn-glass !min-h-[40px]" onClick={() => setConfirmId(null)}>Keep it</button>
                      </div>
                    ) : <button className="btn btn-glass mt-3 !min-h-[40px]" onClick={() => setConfirmId(a.id)}>Cancel appointment</button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {pages > 1 && (
            <div className="mt-4 flex items-center justify-between text-sm">
              <button className="btn btn-glass !min-h-[40px]" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
              <span>Page {page + 1} of {pages}</span>
              <button className="btn btn-glass !min-h-[40px]" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          )}
        </section>

        <div className="space-y-6">
          <section className="glass rounded-glass p-6" aria-labelledby="prof">
            <h2 id="prof" className="flex items-center gap-2 text-xl font-bold"><UserRound aria-hidden /> Your details</h2>
            {patient && !editing && (
              <dl className="mt-4 space-y-2 text-sm">
                <div><dt className="text-mute">Email</dt><dd>{patient.email}</dd></div>
                <div><dt className="text-mute">Mobile</dt><dd>{patient.mobile}</dd></div>
                <div><dt className="text-mute">Address</dt><dd>{patient.address}</dd></div>
                <div><dt className="text-mute">Emergency contact</dt><dd>{patient.emergency_contact_name} · {patient.emergency_contact_phone}</dd></div>
                <div className="flex flex-wrap gap-2 pt-2">
                  <button className="btn btn-glass" onClick={() => setEditing(true)}>Edit details</button>
                  {!delConfirm ? (
                    <button type="button" className="btn btn-glass text-sm text-crit" onClick={() => setDelConfirm(true)}>Request deletion</button>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <button type="button" className="btn btn-primary !min-h-[36px] text-xs" onClick={() => void requestDelete()}>Confirm request</button>
                      <button type="button" className="btn btn-glass !min-h-[36px] text-xs" onClick={() => setDelConfirm(false)}>Cancel</button>
                    </div>
                  )}
                </div>
              </dl>
            )}
            {editing && (
              <form onSubmit={save} className="mt-4 space-y-3" noValidate>
                <Field label="Mobile" name="m" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
                <Field label="Address" name="a" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
                <Field label="Emergency contact name" name="en" value={form.emergency_contact_name} onChange={(e) => setForm({ ...form, emergency_contact_name: e.target.value })} />
                <Field label="Emergency contact mobile" name="ep" value={form.emergency_contact_phone} onChange={(e) => setForm({ ...form, emergency_contact_phone: e.target.value })} />
                {formErr && <p role="alert" className="text-sm text-crit">{formErr}</p>}
                <div className="flex gap-2"><button className="btn btn-primary">Save changes</button><button type="button" className="btn btn-glass" onClick={() => { setEditing(false); setFormErr(null) }}>Cancel</button></div>
              </form>
            )}
          </section>
          <section className="glass rounded-glass p-6" aria-labelledby="all">
            <h2 id="all" className="flex items-center gap-2 text-xl font-bold"><ShieldAlert aria-hidden /> Allergies</h2>
            {allergies.length === 0 ? <p className="mt-3 text-sm text-mute">None recorded. Your doctor or nurse adds these after assessing you.</p> :
              <ul className="mt-3 space-y-1 text-sm">{allergies.map((x) => <li key={x.id}>{x.allergen}{x.reaction ? ` (${x.reaction})` : ''}</li>)}</ul>}
          </section>
        </div>
      </div>
      <PatientRecords />
    </main>
  )
}
