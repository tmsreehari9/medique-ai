import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Clock, Volume2, VolumeX } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/features/authentication/AuthProvider'
import { timeIST } from '@/lib/slug'
import { announceText, formatTokenAnnouncement, isSpeechSupported, loadVoiceEnabled, saveVoiceEnabled } from '@/lib/voice'

interface Doc { id: string; full_name: string; specialization: string | null; user_id: string | null }
interface Appt { id: string; slot_start: string; status: string; doctor_id: string; patients: { full_name: string; patient_code: string } | null; doctors: { full_name: string } | null }
interface Tok {
  id: string; doctor_id: string; token_number: number; status: string; priority: number; priority_reason: string | null
  sort_time: string; issued_at: string; called_at: string | null; started_at: string | null
  patients: { full_name: string; patient_code: string } | null
  appointments: { slot_start: string; reason: string | null } | null
}
interface Pat { id: string; full_name: string; patient_code: string; mobile: string | null }

const ERR: Record<string, string> = {
  already_in_queue: 'That patient already has an active token with this doctor today.', appointment_not_today: 'That appointment is not for today.',
  appointment_not_checkable: 'That appointment cannot be checked in.', priority_reason_required: 'Enter the reason for priority.',
  current_token_active: 'Finish or skip the current token first.', queue_empty: 'No one is waiting.', invalid_transition: 'That change is not allowed for this token.',
  forbidden: 'You are not allowed to do that.', doctor_unavailable: 'That doctor is not available.',
}
const dayStart = (offset = 0) => { const d = new Date(Date.now() + 5.5 * 3600e3 + offset * 864e5).toISOString().slice(0, 10); return `${d}T00:00:00+05:30` }
const fmtElapsed = (iso: string | null, nowMs: number) => {
  if (!iso) return '00:00'
  const sec = Math.max(0, Math.floor((nowMs - new Date(iso).getTime()) / 1000))
  return `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`
}

export default function QueueConsole({ mode }: { mode: 'reception' | 'doctor' }) {
  const { session } = useAuth()
  const [docs, setDocs] = useState<Doc[]>([]); const [appts, setAppts] = useState<Appt[]>([]); const [toks, setToks] = useState<Tok[]>([])
  const [loading, setLoading] = useState(true); const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [q, setQ] = useState(''); const [found, setFound] = useState<Pat[] | null>(null)
  const [walk, setWalk] = useState({ patient: '', doctor: '', priority: false, reason: '' })
  const [voiceOn, setVoiceOn] = useState(() => loadVoiceEnabled('lifecare_staff_voice'))
  const [nowMs, setNowMs] = useState(() => Date.now())
  const prevCalledRef = useRef<Record<string, number> | null>(null)
  const voiceRef = useRef(voiceOn)
  voiceRef.current = voiceOn

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  const load = useCallback(async () => {
    const todayIso = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10)
    const [d, t, a, act] = await Promise.all([
      supabase.from('doctors').select('id,full_name,specialization,user_id').eq('is_active', true).order('full_name'),
      supabase.from('queue_tokens').select('id,doctor_id,token_number,status,priority,priority_reason,sort_time,issued_at,called_at,started_at,patients(full_name,patient_code),appointments(slot_start,reason)').eq('queue_date', todayIso).order('token_number'),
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold">{d.full_name}</h2>
                {d.specialization && <p className="text-xs text-mute">{d.specialization}</p>}
              </div>
              <p className="text-sm text-mute">Total: {done + waiting.length + (active ? 1 : 0)} · Done: {done} · Waiting: {waiting.length}</p>
            </div>
            <div className="mt-3 rounded-pane border border-mute/20 p-3">
              {active ? (<>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm text-mute">{active.status === 'called' ? 'Called' : 'In consultation'}</p>
                  {active.status === 'in_consultation' && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand/15 px-2.5 py-0.5 text-xs font-semibold text-brand">
                      <Clock size={12} aria-hidden /> {fmtElapsed(active.started_at, nowMs)}
                    </span>
                  )}
                </div>
                <p className="font-display text-3xl font-bold text-brand">#{active.token_number}</p>
                <p className="text-sm font-medium">{active.patients?.full_name} ({active.patients?.patient_code})</p>
                {active.appointments?.reason && <p className="mt-1 text-xs text-mute">Concern: {active.appointments.reason}</p>}
                <div className="mt-2 flex flex-wrap gap-2">
                  {active.status === 'called' && <button className="btn btn-primary !min-h-[40px]" onClick={() => run(supabase.rpc('set_token_status', { p_token: active.id, p_status: 'in_consultation' }), 'Consultation started.')}>Start consultation</button>}
                  {active.status === 'in_consultation' && <button className="btn btn-primary !min-h-[40px]" onClick={() => run(supabase.rpc('set_token_status', { p_token: active.id, p_status: 'completed' }), 'Consultation completed.')}>Complete consultation</button>}
                  {active.status === 'in_consultation' && waiting.length > 0 && (
                    <button className="btn btn-glass !min-h-[40px]" onClick={async () => {
                      const { error: e1 } = await supabase.rpc('set_token_status', { p_token: active.id, p_status: 'completed' })
                      if (e1) return setMsg({ ok: false, text: 'Could not complete consultation.' })
                      await run(supabase.rpc('call_next_token', { p_doctor: d.id }), 'Completed and called next patient.')
                    }}>Complete &amp; Next</button>
                  )}
                  {mode === 'doctor' && <Link className="btn btn-glass !min-h-[40px]" to={`/doctor/consultation/${active.id}`}>Open consultation &amp; remarks</Link>}
                  {active.status === 'called' && <button className="btn btn-glass !min-h-[40px]" onClick={() => announceText(formatTokenAnnouncement({ tokenNumber: active.token_number, doctorName: d.full_name }))}><Volume2 size={16} aria-hidden /> Announce</button>}
                  {active.status === 'called' && <button className="btn btn-glass !min-h-[40px]" onClick={() => run(supabase.rpc('set_token_status', { p_token: active.id, p_status: 'skipped' }), 'Token skipped.')}>Skip, not present</button>}
                </div></>) : <p className="text-sm text-mute">No token active.</p>}
            </div>
            <button className="btn btn-primary mt-3" onClick={() => run(supabase.rpc('call_next_token', { p_doctor: d.id }), 'Next token called.')}>Call next</button>
            {waiting.length > 0 && <ol className="mt-4 space-y-1 text-sm">{waiting.map((t, i) => {
              const waitMins = Math.max(0, Math.floor((nowMs - new Date(t.issued_at).getTime()) / 60000))
              return (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span>#{t.token_number} {t.patients?.full_name} <span className="text-xs text-mute">(pos {i + 1} · {waitMins}m wait{t.appointments?.slot_start ? ` · appt ${timeIST(t.appointments.slot_start)}` : ''})</span>{t.priority ? <b className="ml-2 text-warn">Priority</b> : null}</span>
                  <button className="btn btn-glass !min-h-[36px]" onClick={() => run(supabase.rpc('set_token_status', { p_token: t.id, p_status: 'cancelled' }), 'Token cancelled.')}>Cancel</button>
                </li>
              )
            })}</ol>}
          </li>))}</ul>)}
    </main>
  )
}
