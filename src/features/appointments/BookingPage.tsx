import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle2, Volume2, VolumeX } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { timeIST } from '@/lib/slug'
import { announceText, isSpeechSupported, loadVoiceEnabled, saveVoiceEnabled } from '@/lib/voice'

interface Dept { id: string; name: string }
interface Doc { id: string; full_name: string; specialization: string | null }
interface Slot { slot_start: string; slot_end: string }

const today = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10)   // today's date in IST
const plus = (d: number) => new Date(Date.now() + 5.5 * 3600e3 + d * 864e5).toISOString().slice(0, 10)

const hourIST = (iso: string) => Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Kolkata' }).format(new Date(iso)))
export default function BookingPage() {
  const [params] = useSearchParams()
  const [depts, setDepts] = useState<Dept[]>([]); const [docs, setDocs] = useState<Doc[]>([])
  const [dept, setDept] = useState(''); const [doc, setDoc] = useState(params.get('doctor') ?? '')
  const [date, setDate] = useState(today()); const [slots, setSlots] = useState<Slot[] | null>(null)
  const [slot, setSlot] = useState<Slot | null>(null); const [reason, setReason] = useState('')
  const [crowd, setCrowd] = useState<Record<string, number> | null>(null)
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null)
  const [done, setDone] = useState<{ when: string; who: string } | null>(null)
  const [voiceOn, setVoiceOn] = useState(() => loadVoiceEnabled('lifecare_patient_voice'))

  const toggleVoice = () => {
    const next = !voiceOn
    setVoiceOn(next)
    saveVoiceEnabled(next, 'lifecare_patient_voice')
    if (next) announceText('Voice call alerts enabled for your appointment.')
  }

  useEffect(() => {
    setCrowd(null)
    if (!doc) return
    void supabase.rpc('quiet_hours', { p_doctor: doc }).then(({ data }) => setCrowd(data?.enough_data ? (data.hours as Record<string, number>) : null))
  }, [doc])
  useEffect(() => { supabase.from('departments').select('id,name').eq('is_active', true).order('name').then(({ data }) => setDepts(data ?? [])) }, [])

  // A doctor chosen from the doctors page pre-selects the department too.
  useEffect(() => {
    const pre = params.get('doctor')
    if (pre) supabase.from('doctors').select('department_id').eq('id', pre).maybeSingle().then(({ data }) => { if (data) setDept(data.department_id) })
  }, [params])

  useEffect(() => {
    if (!dept) { setDocs([]); return }
    supabase.from('doctors').select('id,full_name,specialization').eq('department_id', dept).eq('is_active', true).order('full_name').then(({ data }) => {
      setDocs(data ?? []); if (!(data ?? []).some((d) => d.id === doc)) setDoc('')
    })
  }, [dept])   // eslint-disable-line react-hooks/exhaustive-deps

  async function loadSlots() {
    if (!doc || !date) { setSlots(null); return }
    setSlot(null); setSlots(null)
    const { data, error } = await supabase.rpc('get_available_slots', { p_doctor: doc, p_date: date })
    if (error) { setErr('Available times could not be loaded.'); setSlots([]); return }
    setErr(null); setSlots((data as Slot[]) ?? [])
  }
  useEffect(() => { loadSlots() }, [doc, date])   // eslint-disable-line react-hooks/exhaustive-deps

  async function confirm() {
    if (!slot || !doc) return
    setBusy(true); setErr(null)
    const { error } = await supabase.rpc('book_appointment', { p_doctor: doc, p_start: slot.slot_start, p_reason: reason.trim() || null })
    setBusy(false)
    if (error) {
      if (error.message.includes('slot_unavailable')) { setErr('Someone just took that time, or you already have an appointment then. Pick another time.'); return loadSlots() }
      return setErr('We could not book that appointment. Please try again.')
    }
    const when = `${new Intl.DateTimeFormat('en-IN', { dateStyle: 'full', timeZone: 'Asia/Kolkata' }).format(new Date(slot.slot_start))} at ${timeIST(slot.slot_start)}`
    const who = docs.find((d) => d.id === doc)?.full_name ?? 'your doctor'
    setDone({ when, who })
    if (voiceOn) announceText(`Appointment booked with ${who}, ${when}. Voice call alerts are enabled for your turn.`)
  }

  const step = done ? 5 : slot ? 4 : doc ? 3 : dept ? 2 : 1
  if (done) return (
    <main className="mx-auto w-[min(560px,calc(100%-24px))] py-16">
      <section className="glass rounded-glass p-8 text-center" role="status">
        <CheckCircle2 className="mx-auto text-ok" size={48} aria-hidden />
        <h1 className="mt-4 text-3xl font-bold">Appointment booked</h1>
        <p className="mt-2 text-mute">{done.who}, {done.when}.</p>
        {isSpeechSupported() && (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={toggleVoice} aria-pressed={voiceOn} className={`btn ${voiceOn ? 'btn-primary' : 'btn-glass'}`}>
              {voiceOn ? <Volume2 size={18} aria-hidden /> : <VolumeX size={18} aria-hidden />}
              {voiceOn ? 'Voice call alert: On' : 'Enable voice call alert'}
            </button>
            <button type="button" onClick={() => announceText(`Appointment booked with ${done.who}, ${done.when}.`)} className="btn btn-glass">
              <Volume2 size={18} aria-hidden /> Test voice call
            </button>
          </div>
        )}
        <Link to="/portal" className="btn btn-primary mt-6">View my appointments</Link>
      </section>
    </main>
  )

  return (
    <main className="mx-auto w-[min(760px,calc(100%-24px))] py-14">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-4xl font-bold">Book an appointment</h1>
        {isSpeechSupported() && (
          <button type="button" onClick={toggleVoice} aria-pressed={voiceOn} className={`btn ${voiceOn ? 'btn-primary' : 'btn-glass'}`}>
            {voiceOn ? <Volume2 size={18} aria-hidden /> : <VolumeX size={18} aria-hidden />}
            {voiceOn ? 'Voice call: On' : 'Enable voice call'}
          </button>
        )}
      </div>
      <p className="mt-2 text-mute" aria-live="polite">Step {step} of 4</p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-mute/20" aria-hidden><div className="h-full rounded-full bg-teal transition-[width] duration-500" style={{ width: `${(step / 4) * 100}%` }} /></div>

      <section className="glass mt-6 space-y-6 rounded-glass p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label htmlFor="d" className="mb-1 block text-sm font-medium">Department</label>
            <select id="d" className="field" value={dept} onChange={(e) => setDept(e.target.value)}><option value="">Choose a department</option>{depts.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
          <div><label htmlFor="dr" className="mb-1 block text-sm font-medium">Doctor</label>
            <select id="dr" className="field" value={doc} disabled={!dept} onChange={(e) => setDoc(e.target.value)}><option value="">{dept ? (docs.length ? 'Choose a doctor' : 'No doctors available') : 'Choose a department first'}</option>{docs.map((x) => <option key={x.id} value={x.id}>{x.full_name}{x.specialization ? `, ${x.specialization}` : ''}</option>)}</select></div>
        </div>
        <div><label htmlFor="dt" className="mb-1 block text-sm font-medium">Date</label>
          <input id="dt" type="date" className="field max-w-xs" min={today()} max={plus(60)} value={date} onChange={(e) => setDate(e.target.value)} /></div>

        {doc && (
          <div>
            <h2 className="text-lg font-bold">Available times</h2>
            {crowd && slots && slots.length > 0 && (
              <p className="mt-2 text-sm">Usually quieter: {[...slots].sort((a, b) => (crowd[String(hourIST(a.slot_start))] ?? 0) - (crowd[String(hourIST(b.slot_start))] ?? 0) || a.slot_start.localeCompare(b.slot_start)).slice(0, 3).map((s) => (
                <button key={s.slot_start} className="btn btn-glass mx-1 !px-2" onClick={() => setSlot(s)}>{timeIST(s.slot_start)}</button>))} <span className="text-mute">(based on past bookings; an estimate only)</span></p>)}
            {slots === null ? <p role="status" className="mt-2 text-mute">Checking the doctor’s schedule…</p> :
              slots.length === 0 ? <p className="mt-2 text-mute">No times are open on this date. Try another day.</p> : (
                <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">{slots.map((s) => (
                  <li key={s.slot_start}><button className={`btn w-full !px-2 ${slot?.slot_start === s.slot_start ? 'btn-primary' : 'btn-glass'}`} aria-pressed={slot?.slot_start === s.slot_start} onClick={() => setSlot(s)}>{timeIST(s.slot_start)}</button></li>))}</ul>)}
          </div>)}

        {slot && (
          <div className="space-y-3">
            <div><label htmlFor="r" className="mb-1 block text-sm font-medium">Reason for visit (optional)</label>
              <input id="r" className="field" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} /></div>
            <button className="btn btn-primary" onClick={confirm} disabled={busy}>{busy ? 'Booking…' : `Confirm ${timeIST(slot.slot_start)}`}</button>
          </div>)}
        {err && <p role="alert" className="text-crit">{err}</p>}
      </section>
    </main>
  )
}
