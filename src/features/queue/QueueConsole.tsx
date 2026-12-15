import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Volume2, VolumeX } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/features/authentication/AuthProvider'
import { timeIST } from '@/lib/slug'
import { announceText, formatTokenAnnouncement, isSpeechSupported, loadVoiceEnabled, saveVoiceEnabled } from '@/lib/voice'

interface Doc { id: string; full_name: string; user_id: string | null }
interface Appt { id: string; slot_start: string; status: string; doctor_id: string; patients: { full_name: string; patient_code: string } | null; doctors: { full_name: string } | null }
interface Tok { id: string; doctor_id: string; token_number: number; status: string; priority: number; priority_reason: string | null; sort_time: string; patients: { full_name: string; patient_code: string } | null }
interface Pat { id: string; full_name: string; patient_code: string; mobile: string | null }

const ERR: Record<string, string> = {
  already_in_queue: 'That patient already has an active token with this doctor today.', appointment_not_today: 'That appointment is not for today.',
  appointment_not_checkable: 'That appointment cannot be checked in.', priority_reason_required: 'Enter the reason for priority.',
  current_token_active: 'Finish or skip the current token first.', queue_empty: 'No one is waiting.', invalid_transition: 'That change is not allowed for this token.',
  forbidden: 'You are not allowed to do that.', doctor_unavailable: 'That doctor is not available.',
}
const dayStart = (offset = 0) => { const d = new Date(Date.now() + 5.5 * 3600e3 + offset * 864e5).toISOString().slice(0, 10); return `${d}T00:00:00+05:30` }
const todayStr = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10)

export default function QueueConsole({ mode }: { mode: 'reception' | 'doctor' }) {
  const { session } = useAuth()
  const [docs, setDocs] = useState<Doc[]>([]); const [appts, setAppts] = useState<Appt[]>([]); const [toks, setToks] = useState<Tok[]>([])
  const [loading, setLoading] = useState(true); const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [q, setQ] = useState(''); const [found, setFound] = useState<Pat[] | null>(null)
  const [walk, setWalk] = useState({ patient: '', doctor: '', priority: false, reason: '' })
  const [voiceOn, setVoiceOn] = useState(() => loadVoiceEnabled('lifecare_staff_voice'))
  const prevCalledRef = useRef<Record<string, number> | null>(null)
  const voiceRef = useRef(voiceOn)
  voiceRef.current = voiceOn

  const load = useCallback(async () => {
    const [d, t, a, act] = await Promise.all([
      supabase.from('doctors').select('id,full_name,user_id').eq('is_active', true).order('full_name'),
      supabase.from('queue_tokens').select('id,doctor_id,token_number,status,priority,priority_reason,sort_time,patients(full_name,patient_code)').eq('queue_date', todayStr()).order('token_number'),
      mode === 'reception' ? supabase.from('appointments').select('id,slot_start,status,doctor_id,patients(full_name,patient_code),doctors(full_name)').gte('slot_start', dayStart()).lt('slot_start', dayStart(1)).in('status', ['booked', 'confirmed']).order('slot_start') : Promise.resolve({ data: [] }),
      mode === 'doctor' ? supabase.rpc('acting_doctor_id') : Promise.resolve({ data: null }),
    ])
    const all = (d.data as Doc[]) ?? []
    const actingId = (act.data as string | null) ?? null
    const visibleDocs = mode === 'doctor' ? (actingId ? all.filter((x) => x.id === actingId) : all.filter((x) => x.user_id === session?.user.id)) : all
    const tokList = (t.data as unknown as Tok[]) ?? []
    setDocs(visibleDocs); setToks(tokList); setAppts((a.data as unknown as Appt[]) ?? []); setLoading(false)

    const nextCalled: Record<string, number> = {}
    for (const tok of tokList) {
      if (tok.status === 'called') nextCalled[tok.doctor_id] = tok.token_number
    }
    if (prevCalledRef.current && voiceRef.current) {
      for (const doc of visibleDocs) {
        const num = nextCalled[doc.id]
        if (num && prevCalledRef.current[doc.id] !== num) {
          announceText(formatTokenAnnouncement({ tokenNumber: num, doctorName: doc.full_name }))
          break
        }
      }
    }
    prevCalledRef.current = nextCalled
  }, [mode, session?.user.id])

  useEffect(() => {
    load()
    const ch = supabase.channel('queue-console').on('postgres_changes', { event: '*', schema: 'public', table: 'queue_tokens' }, load).subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [load])

  async function run(p: PromiseLike<{ error: { message: string } | null }>, ok: string) {
    const { error } = await p
    if (error) { const k = Object.keys(ERR).find((x) => error.message.includes(x)); return setMsg({ ok: false, text: k ? ERR[k] : 'That did not work. Please try again.' }) }
    setMsg({ ok: true, text: ok }); load()
  }

  async function search(e: FormEvent) {
    e.preventDefault()
    const s = q.replace(/[^\p{L}\p{N}\s+-]/gu, '').trim()
    if (s.length < 2) return setMsg({ ok: false, text: 'Type at least 2 characters to search.' })
    const { data } = await supabase.from('patients').select('id,full_name,patient_code,mobile').or(`full_name.ilike.%${s}%,patient_code.ilike.%${s}%,mobile.ilike.%${s}%`).limit(8)
    setFound((data as Pat[]) ?? []); setMsg(null)
  }

  const byDoc = useMemo(() => docs.map((d) => {
    const mine = toks.filter((t) => t.doctor_id === d.id)
    return { d, active: mine.find((t) => t.status === 'called' || t.status === 'in_consultation'),
      waiting: mine.filter((t) => t.status === 'waiting').sort((a, b) => b.priority - a.priority || a.sort_time.localeCompare(b.sort_time) || a.token_number - b.token_number),
      done: mine.filter((t) => t.status === 'completed').length }
  }), [docs, toks])

  if (loading) return <p role="status" className="p-10 text-mute">Loading the queue…</p>
  const toggleVoice = () => {
    const next = !voiceOn
    setVoiceOn(next)
    saveVoiceEnabled(next, 'lifecare_staff_voice')
    if (next) announceText('Voice call announcements enabled.')
  }
  return (
    <main className="mx-auto w-[min(1120px,calc(100%-24px))] py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">{mode === 'reception' ? 'Reception queue' : 'My queue'}</h1>
          <p className="mt-1 text-sm text-mute">Updates live. Emergencies do not use this queue; follow the hospital’s clinical triage procedure.</p>
        </div>
        {isSpeechSupported() && (
          <button type="button" onClick={toggleVoice} aria-pressed={voiceOn} className={`btn ${voiceOn ? 'btn-primary' : 'btn-glass'}`}>
            {voiceOn ? <Volume2 size={18} aria-hidden /> : <VolumeX size={18} aria-hidden />}
            {voiceOn ? 'Voice call: On' : 'Enable voice call'}
          </button>
        )}
      </div>
      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`mt-4 rounded-pane p-3 ${msg.ok ? 'bg-ok/10 text-ok' : 'bg-crit/10 text-crit'}`}>{msg.text}</p>}

      {mode === 'reception' && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <section className="glass rounded-glass p-6" aria-labelledby="ap">
            <h2 id="ap" className="text-xl font-bold">Today’s appointments</h2>
            {appts.length === 0 ? <p className="mt-3 text-sm text-mute">No appointments waiting for check-in.</p> :
              <ul className="mt-3 space-y-2">{appts.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-pane border border-mute/20 p-3 text-sm">
                  <span><b>{timeIST(a.slot_start)}</b> {a.patients?.full_name} <span className="text-mute">({a.patients?.patient_code}) with {a.doctors?.full_name}</span></span>
                  <button className="btn btn-primary !min-h-[40px]" onClick={() => run(supabase.rpc('issue_token', { p_appointment: a.id }), 'Checked in. Token issued.')}>Check in</button>
                </li>))}</ul>}
          </section>
          <section className="glass rounded-glass p-6" aria-labelledby="wk">
            <h2 id="wk" className="text-xl font-bold">Walk-in patient</h2>
            <form onSubmit={search} className="mt-3 flex gap-2"><input className="field" aria-label="Search patient by name, ID or mobile" placeholder="Name, patient ID or mobile" value={q} onChange={(e) => setQ(e.target.value)} /><button className="btn btn-glass">Search</button></form>
            {found && (found.length === 0 ? <p className="mt-2 text-sm text-mute">No patient found. Register them first.</p> :
              <ul className="mt-2 space-y-1">{found.map((p) => <li key={p.id}><button className={`w-full rounded-pane px-3 py-2 text-left text-sm ${walk.patient === p.id ? 'bg-brand/10 font-semibold' : 'hover:bg-mute/10'}`} onClick={() => setWalk({ ...walk, patient: p.id })}>{p.full_name} · {p.patient_code} · {p.mobile}</button></li>)}</ul>)}
            <select aria-label="Doctor" className="field mt-3" value={walk.doctor} onChange={(e) => setWalk({ ...walk, doctor: e.target.value })}><option value="">Choose a doctor</option>{docs.map((d) => <option key={d.id} value={d.id}>{d.full_name}</option>)}</select>
            <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={walk.priority} onChange={(e) => setWalk({ ...walk, priority: e.target.checked })} /> Priority under hospital policy</label>
            {walk.priority && <input className="field mt-2" aria-label="Reason for priority" placeholder="Reason, as per policy" value={walk.reason} onChange={(e) => setWalk({ ...walk, reason: e.target.value })} />}
            <button className="btn btn-primary mt-3" onClick={() => {
              if (!walk.patient || !walk.doctor) return setMsg({ ok: false, text: 'Choose a patient and a doctor.' })
              run(supabase.rpc('issue_token', { p_patient: walk.patient, p_doctor: walk.doctor, p_priority: walk.priority, p_priority_reason: walk.priority ? walk.reason : null }), 'Token issued.')
              setWalk({ patient: '', doctor: walk.doctor, priority: false, reason: '' })
            }}>Issue token</button>
          </section>
        </div>)}

      {byDoc.length === 0 ? (
        <div className="glass mt-6 flex flex-wrap items-center justify-between gap-3 rounded-glass p-6 text-mute">
          <span>{mode === 'doctor' ? 'No doctor profile is active for this session yet. Select your doctor profile or ask an administrator to link it.' : 'No active doctors.'}</span>
          {mode === 'doctor' && <Link className="btn btn-primary" to="/doctor/select">Select doctor &amp; PIN</Link>}
        </div>
      ) : (
        <ul className="mt-6 grid gap-4 md:grid-cols-2">{byDoc.map(({ d, active, waiting, done }) => (
          <li key={d.id} className="glass rounded-glass p-6">
            <h2 className="text-xl font-bold">{d.full_name}</h2><p className="text-sm text-mute">Seen today: {done} · Waiting: {waiting.length}</p>
            <div className="mt-3 rounded-pane border border-mute/20 p-3">
              {active ? (<>
                <p className="text-sm text-mute">{active.status === 'called' ? 'Called' : 'In consultation'}</p>
                <p className="font-display text-3xl font-bold text-brand">#{active.token_number}</p><p className="text-sm">{active.patients?.full_name} ({active.patients?.patient_code})</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {active.status === 'called' && <button className="btn btn-primary !min-h-[40px]" onClick={() => run(supabase.rpc('set_token_status', { p_token: active.id, p_status: 'in_consultation' }), 'Consultation started.')}>Start consultation</button>}
                  {active.status === 'in_consultation' && <button className="btn btn-primary !min-h-[40px]" onClick={() => run(supabase.rpc('set_token_status', { p_token: active.id, p_status: 'completed' }), 'Consultation completed.')}>Complete</button>}
                  {mode === 'doctor' && <Link className="btn btn-glass !min-h-[40px]" to={`/doctor/consultation/${active.id}`}>Open consultation</Link>}
                  {active.status === 'called' && <button className="btn btn-glass !min-h-[40px]" onClick={() => announceText(formatTokenAnnouncement({ tokenNumber: active.token_number, doctorName: d.full_name }))}><Volume2 size={16} aria-hidden /> Announce</button>}
                  {active.status === 'called' && <button className="btn btn-glass !min-h-[40px]" onClick={() => run(supabase.rpc('set_token_status', { p_token: active.id, p_status: 'skipped' }), 'Token skipped.')}>Skip, not present</button>}
                </div></>) : <p className="text-sm text-mute">No token active.</p>}
            </div>
            <button className="btn btn-primary mt-3" onClick={() => run(supabase.rpc('call_next_token', { p_doctor: d.id }), 'Next token called.')}>Call next</button>
            {waiting.length > 0 && <ol className="mt-4 space-y-1 text-sm">{waiting.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-2"><span>#{t.token_number} {t.patients?.full_name}{t.priority ? <b className="ml-2 text-warn">Priority</b> : null}</span>
                <button className="btn btn-glass !min-h-[36px]" onClick={() => run(supabase.rpc('set_token_status', { p_token: t.id, p_status: 'cancelled' }), 'Token cancelled.')}>Cancel</button></li>))}</ol>}
          </li>))}</ul>)}
    </main>
  )
}
