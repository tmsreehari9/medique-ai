import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, CheckCircle2, Mic, MicOff, Pause, Play, PhoneOff, RotateCcw, Send, ShieldCheck, Sparkles, Volume2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { timeIST } from '@/lib/slug'
import { announceText, isSpeechSupported } from '@/lib/voice'
import { evaluateSymptoms } from '@/lib/triage'

interface PatientInfo {
  id: string; full_name: string; date_of_birth: string | null; gender: string | null
  email: string | null; mobile: string | null; address: string | null
  emergency_contact_name: string | null; emergency_contact_phone: string | null
}
interface Dept { id: string; name: string }
interface AssignedDoc {
  doctor_id: string; doctor_name: string; specialization: string; experience_years: number | null
  consultation_fee: number; queue_waiting: number; remaining_capacity: number; best_start: string; best_end: string
}
interface AssignResult {
  matched: boolean; department?: string; date?: string
  recommended: AssignedDoc | null; alternatives: AssignedDoc[]
  next_dates: { date: string; doctor_id: string; doctor_name: string; first_slot: string }[]
}

interface SpeechRecLike {
  lang: string; interimResults: boolean; maxAlternatives: number
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: (() => void) | null; onend: (() => void) | null
  start: () => void; stop: () => void
}

function getSpeechRec(): (new () => SpeechRecLike) | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { SpeechRecognition?: new () => SpeechRecLike; webkitSpeechRecognition?: new () => SpeechRecLike }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

const todayIST = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10)

type FormState = {
  full_name: string; date_of_birth: string; gender: string; mobile: string; address: string; emergency_contact_name: string
  concern: string; symptoms: string; duration: string; prior_consult: string; conditions: string
  medicines: string; allergies: string; history: string; preferred_date: string; preferred_time: string; department_id: string
}

interface StepDef { key: keyof FormState; qEn: string; qMl: string; kind: 'text' | 'date' | 'time' | 'gender' | 'dept' }

const STEPS: StepDef[] = [
  { key: 'full_name', qEn: 'Please confirm your full name.', qMl: 'നിങ്ങളുടെ മുഴുവൻ പേര് ദയവായി സ്ഥിരീകരിക്കുക.', kind: 'text' },
  { key: 'date_of_birth', qEn: 'What is your date of birth?', qMl: 'നിങ്ങളുടെ ജനനത്തീയതി എന്താണ്?', kind: 'date' },
  { key: 'gender', qEn: 'What is your gender?', qMl: 'നിങ്ങളുടെ ലിംഗഭേദം തിരഞ്ഞെടുക്കുക.', kind: 'gender' },
  { key: 'mobile', qEn: 'What is your contact phone number?', qMl: 'നിങ്ങളുടെ ഫോൺ നമ്പർ ദയവായി പറയുക.', kind: 'text' },
  { key: 'address', qEn: 'What is your residential address?', qMl: 'നിങ്ങളുടെ മേൽവിലാസം എന്താണ്?', kind: 'text' },
  { key: 'emergency_contact_name', qEn: 'Who should we contact in an emergency? (optional)', qMl: 'അടിയന്തിര സാഹചര്യത്തിൽ ആരെ ബന്ധപ്പെടണം?', kind: 'text' },
  { key: 'concern', qEn: 'What is your main health concern today?', qMl: 'ഇന്നത്തെ പ്രധാന ആരോഗ്യപ്രശ്നം എന്താണ്?', kind: 'text' },
  { key: 'symptoms', qEn: 'Please describe your symptoms in detail.', qMl: 'നിങ്ങളുടെ ലക്ഷണങ്ങൾ വിശദമായി പറയുക.', kind: 'text' },
  { key: 'duration', qEn: 'How long have these symptoms been present?', qMl: 'ഈ ലക്ഷണങ്ങൾ എത്ര ദിവസമായിട്ടുണ്ട്?', kind: 'text' },
  { key: 'prior_consult', qEn: 'Have you consulted a doctor for this before?', qMl: 'ഇതിനായി മുമ്പ് ഡോക്ടറെ കണ്ടിട്ടുണ്ടോ?', kind: 'text' },
  { key: 'conditions', qEn: 'Do you have any existing medical conditions like diabetes or high blood pressure?', qMl: 'നിങ്ങൾക്ക് നിലവിൽ മറ്റ് അസുഖങ്ങൾ ഉണ്ടോ?', kind: 'text' },
  { key: 'medicines', qEn: 'Are you currently taking any medicines?', qMl: 'നിലവിൽ എന്തെങ്കിലും മരുന്നുകൾ കഴിക്കുന്നുണ്ടോ?', kind: 'text' },
  { key: 'allergies', qEn: 'Do you have any known allergies?', qMl: 'നിങ്ങൾക്ക് എന്തെങ്കിലും അലർജി ഉണ്ടോ?', kind: 'text' },
  { key: 'history', qEn: 'Any relevant previous surgeries or medical history?', qMl: 'മുമ്പ് ശസ്ത്രക്രിയകളോ മറ്റ് ചികിത്സകളോ ഉണ്ടായിട്ടുണ്ടോ?', kind: 'text' },
  { key: 'preferred_date', qEn: 'Which consultation date do you prefer?', qMl: 'ഏത് തീയതിയാണ് നിങ്ങൾക്ക് സൗകര്യപ്രദം?', kind: 'date' },
  { key: 'preferred_time', qEn: 'What consultation time do you prefer?', qMl: 'ഏത് സമയമാണ് നിങ്ങൾക്ക് സൗകര്യപ്രദം?', kind: 'time' },
  { key: 'department_id', qEn: 'Which medical specialization would you like to consult?', qMl: 'ഏത് വിഭാഗത്തിലെ ഡോക്ടറെയാണ് കാണാൻ ആഗ്രഹിക്കുന്നത്?', kind: 'dept' },
]

export default function VoiceConsultationAssistant({ patient, onClose, onBooked }: { patient: PatientInfo; onClose: () => void; onBooked: () => void }) {
  const [phase, setPhase] = useState<'consent' | 'interview' | 'emergency' | 'assign' | 'confirmed'>('consent')
  const [lang, setLang] = useState<'en-IN' | 'ml-IN'>('en-IN')
  const [micAllowed, setMicAllowed] = useState<boolean | null>(null)
  const [paused, setPaused] = useState(false)
  const [listening, setListening] = useState(false)
  const [idx, setIdx] = useState(0)
  const [draft, setDraft] = useState('')
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [depts, setDepts] = useState<Dept[]>([])
  const [transcript, setTranscript] = useState<{ role: 'ai' | 'user'; text: string }[]>([])
  const [emergencyReason, setEmergencyReason] = useState('')
  const [assign, setAssign] = useState<AssignResult | null>(null)
  const [selectedDoc, setSelectedDoc] = useState<AssignedDoc | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [bookedInfo, setBookedInfo] = useState<{ appointment_code: string; doctor_name: string; department: string; token_number: number | null } | null>(null)
  const recRef = useRef<SpeechRecLike | null>(null)

  const [form, setForm] = useState<FormState>({
    full_name: patient.full_name || '', date_of_birth: patient.date_of_birth || '', gender: patient.gender || 'undisclosed',
    mobile: patient.mobile || '', address: patient.address || '', emergency_contact_name: patient.emergency_contact_name || '',
    concern: '', symptoms: '', duration: '', prior_consult: '', conditions: '', medicines: '', allergies: '', history: '',
    preferred_date: todayIST(), preferred_time: '10:00', department_id: '',
  })

  useEffect(() => {
    void supabase.from('departments').select('id,name').eq('is_active', true).order('name').then(({ data }) => setDepts((data as Dept[]) ?? []))
    return () => { recRef.current?.stop(); if (isSpeechSupported()) window.speechSynthesis.cancel() }
  }, [])

  const curStep = STEPS[idx]
  const currentQ = lang === 'ml-IN' ? curStep.qMl : curStep.qEn

  useEffect(() => {
    if (phase !== 'interview' || paused) return
    setDraft(form[curStep.key] || '')
    const msg = idx === 0
      ? `Hello ${patient.full_name || 'there'}. I am your Lifecare registration assistant. I collect registration details and do not replace a doctor's consultation. ${currentQ}`
      : currentQ
    setTranscript((t) => (t[t.length - 1]?.text === msg ? t : [...t, { role: 'ai', text: msg }]))
    if (isSpeechSupported()) announceText(msg, { chime: idx === 0, lang })
  }, [phase, idx, paused, lang]) // eslint-disable-line react-hooks/exhaustive-deps

  const startSession = async (withMic: boolean) => {
    setErr(null)
    if (withMic && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        stream.getTracks().forEach((t) => t.stop())
        setMicAllowed(true)
      } catch {
        setMicAllowed(false)
      }
    } else {
      setMicAllowed(false)
    }
    const { data } = await supabase.from('voice_consultation_sessions').insert({
      patient_id: patient.id, language: lang, consent_given: true, consent_at: new Date().toISOString(), status: 'in_progress',
    }).select('id').single()
    if (data?.id) setSessionId(data.id)
    setPhase('interview')
  }

  const runAssignment = async (nextForm: FormState) => {
    setBusy(true); setErr(null)
    const { data, error } = await supabase.rpc('auto_assign_doctor', {
      p_department: nextForm.department_id,
      p_date: nextForm.preferred_date || todayIST(),
      p_preferred_time: nextForm.preferred_time ? `${nextForm.preferred_time}:00` : null,
    })
    setBusy(false)
    if (error) { setErr('Could not find available doctors right now.'); return }
    const res = data as AssignResult
    setAssign(res)
    setSelectedDoc(res.recommended)
    setPhase('assign')
    if (res.recommended && isSpeechSupported()) {
      announceText(`We found ${res.recommended.doctor_name} in ${res.department} at ${timeIST(res.recommended.best_start)}. Please review and confirm your appointment.`, { chime: false, lang })
    }
  }

  const submitAnswer = async (valOverride?: string) => {
    const val = (valOverride ?? draft).trim()
    const key = curStep.key
    const nextForm = { ...form, [key]: val }
    setForm(nextForm)
    const nextTranscript = [...transcript, { role: 'user' as const, text: val || '(Skipped)' }]
    setTranscript(nextTranscript)

    if (key === 'concern' || key === 'symptoms') {
      const triage = evaluateSymptoms(`${nextForm.concern} ${nextForm.symptoms}`)
      if (triage.emergency) {
        setEmergencyReason(triage.emergencyReason ?? 'Urgent symptoms reported')
        setPhase('emergency')
        if (sessionId) {
          await supabase.from('voice_consultation_sessions').update({
            status: 'emergency', emergency_flagged: true, structured_data: nextForm, transcript: nextTranscript,
          }).eq('id', sessionId)
        }
        if (isSpeechSupported()) announceText('Urgent symptoms detected. Please stop routine booking and seek immediate emergency care or call 108.', { chime: true, lang })
        return
      }
      if (!nextForm.department_id) {
        const match = depts.find((d) => d.name.toLowerCase() === triage.suggestedDepartment.toLowerCase())
        if (match) nextForm.department_id = match.id
        setForm(nextForm)
      }
    }

    if (sessionId) {
      void supabase.from('voice_consultation_sessions').update({ structured_data: nextForm, transcript: nextTranscript }).eq('id', sessionId)
    }

    if (idx < STEPS.length - 1) {
      setIdx(idx + 1)
    } else {
      await runAssignment(nextForm)
    }
  }

  const toggleMic = () => {
    if (listening) { recRef.current?.stop(); setListening(false); return }
    const Ctor = getSpeechRec()
    if (!Ctor) { setErr('Voice recognition is not supported in this browser. Please type your answer below.'); return }
    const rec = new Ctor()
    rec.lang = lang; rec.interimResults = false; rec.maxAlternatives = 1
    rec.onresult = (e) => {
      const spoken = e.results?.[0]?.[0]?.transcript ?? ''
      if (curStep.kind === 'dept') {
        const m = depts.find((d) => d.name.toLowerCase().includes(spoken.toLowerCase()) || spoken.toLowerCase().includes(d.name.toLowerCase()))
        if (m) { void submitAnswer(m.id); return }
      }
      setDraft(spoken)
    }
    rec.onerror = () => { setListening(false); setErr('Could not hear clearly. You can try speaking again or type your answer.') }
    rec.onend = () => setListening(false)
    recRef.current = rec
    setListening(true)
    rec.start()
  }

  const confirmBooking = async () => {
    if (!selectedDoc) return
    setBusy(true); setErr(null)
    const reasonSummary = [form.concern, form.symptoms && `Symptoms: ${form.symptoms}`, form.duration && `Duration: ${form.duration}`, form.allergies && `Allergies: ${form.allergies}`].filter(Boolean).join(' · ').slice(0, 200)
    const isToday = (selectedDoc.best_start.slice(0, 10) === todayIST())
    const { data, error } = await supabase.rpc('confirm_voice_booking', {
      p_session_id: sessionId,
      p_doctor: selectedDoc.doctor_id,
      p_start: selectedDoc.best_start,
      p_reason: reasonSummary || null,
      p_patient_patch: {
        full_name: form.full_name, date_of_birth: form.date_of_birth, gender: form.gender,
        mobile: form.mobile, address: form.address, emergency_contact_name: form.emergency_contact_name,
      },
      p_issue_today_token: isToday,
    })
    setBusy(false)
    if (error) { setErr(error.message.includes('slot_unavailable') ? 'That slot was just taken. Please pick another doctor or date.' : 'Could not confirm appointment.'); return }
    setBookedInfo(data as { appointment_code: string; doctor_name: string; department: string; token_number: number | null })
    setPhase('confirmed')
    onBooked()
    if (isSpeechSupported()) announceText(`Appointment confirmed with ${selectedDoc.doctor_name}.`, { chime: true, lang })
  }

  const suggestedDept = evaluateSymptoms(`${form.concern} ${form.symptoms}`).suggestedDepartment

  return (
    <section className="glass mt-6 rounded-glass border border-brand/30 p-6" aria-label="AI Voice Consultation">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-mute/20 pb-4">
        <div className="flex items-center gap-2">
          <Sparkles className="text-brand" size={20} aria-hidden />
          <h2 className="text-xl font-bold">AI Voice Consultation Assistant</h2>
        </div>
        <button type="button" onClick={onClose} className="btn btn-glass !min-h-[36px] text-sm text-crit">
          <PhoneOff size={16} aria-hidden /> End conversation
        </button>
      </div>

      {phase === 'consent' && (
        <div className="mt-5 space-y-4">
          <div className="flex items-start gap-3 rounded-pane bg-brand/10 p-4 text-sm">
            <ShieldCheck className="mt-0.5 shrink-0 text-brand" size={20} aria-hidden />
            <div>
              <p className="font-semibold">Privacy & Microphone Consent</p>
              <p className="mt-1 text-mute">
                This assistant collects your registration details and symptoms to recommend an appropriate doctor.
                It does <b>not</b> diagnose diseases or replace a medical consultation. Raw audio is <b>not</b> recorded or stored — only your structured registration answers are saved.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-sm font-medium" htmlFor="vc-lang">Voice language:</label>
            <select id="vc-lang" className="field max-w-[200px]" value={lang} onChange={(e) => setLang(e.target.value as 'en-IN' | 'ml-IN')}>
              <option value="en-IN">English (India)</option>
              <option value="ml-IN">Malayalam (മലയാളം)</option>
            </select>
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="btn btn-primary" onClick={() => void startSession(true)}>
              <Mic size={18} aria-hidden /> Allow Microphone & Start
            </button>
            <button type="button" className="btn btn-glass" onClick={() => void startSession(false)}>
              Continue with Text Only
            </button>
          </div>
        </div>
      )}

      {phase === 'interview' && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="text-mute">Question {idx + 1} of {STEPS.length}</span>
            <div className="flex flex-wrap gap-2">
              {isSpeechSupported() && (
                <button type="button" className="btn btn-glass !min-h-[34px] text-xs" onClick={() => announceText(currentQ, { chime: false, lang })}>
                  <Volume2 size={14} aria-hidden /> Repeat
                </button>
              )}
              <button type="button" className="btn btn-glass !min-h-[34px] text-xs" onClick={() => setPaused((p) => !p)}>
                {paused ? <Play size={14} aria-hidden /> : <Pause size={14} aria-hidden />} {paused ? 'Resume' : 'Pause'}
              </button>
              {idx > 0 && (
                <button type="button" className="btn btn-glass !min-h-[34px] text-xs" onClick={() => setIdx(idx - 1)}>
                  <RotateCcw size={14} aria-hidden /> Edit previous
                </button>
              )}
            </div>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-mute/20"><div className="h-full bg-teal transition-[width] duration-300" style={{ width: `${((idx + 1) / STEPS.length) * 100}%` }} /></div>

          <div className="max-h-48 space-y-2 overflow-y-auto rounded-pane border border-mute/20 p-3 text-sm">
            {transcript.map((m, i) => (
              <div key={i} className={`rounded-pane px-3 py-2 ${m.role === 'ai' ? 'bg-brand/10 text-ink' : 'ml-8 bg-teal/15 text-ink'}`}>
                <span className="mr-2 text-xs font-semibold uppercase text-mute">{m.role === 'ai' ? 'Assistant' : 'You'}:</span>{m.text}
              </div>
            ))}
          </div>

          {!paused && (
            <div className="space-y-3">
              {curStep.kind === 'gender' ? (
                <div className="flex flex-wrap gap-2">
                  {['female', 'male', 'other', 'undisclosed'].map((g) => (
                    <button key={g} type="button" className={`btn ${draft === g ? 'btn-primary' : 'btn-glass'}`} onClick={() => void submitAnswer(g)}>{g}</button>
                  ))}
                </div>
              ) : curStep.kind === 'dept' ? (
                <div className="space-y-2">
                  <p className="text-sm text-mute">AI suggestion based on your concern: <b>{suggestedDept}</b></p>
                  <div className="flex flex-wrap gap-2">
                    {depts.map((d) => (
                      <button key={d.id} type="button" className={`btn !min-h-[36px] text-sm ${form.department_id === d.id ? 'btn-primary' : 'btn-glass'}`} onClick={() => void submitAnswer(d.id)}>
                        {d.name}{d.name.toLowerCase() === suggestedDept.toLowerCase() ? ' ★' : ''}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); void submitAnswer() }}>
                  <input
                    className="field flex-1"
                    type={curStep.kind === 'date' ? 'date' : curStep.kind === 'time' ? 'time' : 'text'}
                    min={curStep.key === 'preferred_date' ? todayIST() : undefined}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Type your answer or use Speak…"
                    aria-label={currentQ}
                  />
                  {micAllowed && getSpeechRec() && (
                    <button type="button" onClick={toggleMic} className={`btn ${listening ? 'btn-primary animate-pulse' : 'btn-glass'}`} aria-pressed={listening}>
                      {listening ? <MicOff size={18} aria-hidden /> : <Mic size={18} aria-hidden />}
                      {listening ? 'Listening…' : 'Speak'}
                    </button>
                  )}
                  <button type="submit" className="btn btn-primary" disabled={busy}>
                    <Send size={16} aria-hidden /> Next
                  </button>
                </form>
              )}
            </div>
          )}
          {err && <p role="alert" className="text-sm text-crit">{err}</p>}
        </div>
      )}

      {phase === 'emergency' && (
        <div className="mt-5 rounded-pane border border-crit/40 bg-crit/10 p-5" role="alert">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 shrink-0 text-crit" size={24} aria-hidden />
            <div>
              <h3 className="text-lg font-bold text-crit">Seek Immediate Emergency Care</h3>
              <p className="mt-1 text-sm">Detected urgent symptoms: <b>{emergencyReason}</b>. Routine appointment booking has been paused for your safety.</p>
              <p className="mt-2 text-sm">Please visit the nearest <b>Emergency Department</b> immediately or call <b>108</b> / <b>112</b>.</p>
            </div>
          </div>
        </div>
      )}

      {phase === 'assign' && assign && (
        <div className="mt-5 space-y-4">
          <h3 className="text-lg font-bold">AI Doctor Assignment & Review</h3>
          {assign.matched && selectedDoc ? (
            <div className="rounded-pane border border-brand/30 bg-brand/5 p-4">
              <p className="text-xs font-semibold uppercase text-brand">Recommended Doctor ({assign.department})</p>
              <p className="mt-1 text-xl font-bold">{selectedDoc.doctor_name}</p>
              <p className="text-sm text-mute">
                {selectedDoc.specialization} · {selectedDoc.experience_years ?? 5}+ yrs · Fee ₹{selectedDoc.consultation_fee} · Waiting: {selectedDoc.queue_waiting} · Remaining capacity: {selectedDoc.remaining_capacity}
              </p>
              <p className="mt-2 text-sm font-semibold">Slot: {new Date(selectedDoc.best_start).toLocaleDateString('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' })} at {timeIST(selectedDoc.best_start)}</p>
              {assign.alternatives.length > 0 && (
                <div className="mt-3">
                  <p className="text-xs text-mute">Other available doctors in {assign.department}:</p>
                  <div className="mt-1 flex flex-wrap gap-2">
                    {[assign.recommended!, ...assign.alternatives].map((d) => (
                      <button key={d.doctor_id} type="button" onClick={() => setSelectedDoc(d)} className={`btn !min-h-[34px] text-xs ${selectedDoc.doctor_id === d.doctor_id ? 'btn-primary' : 'btn-glass'}`}>
                        {d.doctor_name} ({timeIST(d.best_start)})
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void confirmBooking()}>
                  {busy ? 'Confirming…' : 'Confirm Appointment'}
                </button>
                <button type="button" className="btn btn-glass text-sm" onClick={() => { setIdx(0); setPhase('interview') }}>Edit answers</button>
              </div>
            </div>
          ) : (
            <div className="rounded-pane border border-mute/20 p-4 text-sm">
              <p className="font-semibold">No doctors available in {assign.department} on {assign.date}.</p>
              {assign.next_dates.length > 0 && (
                <div className="mt-3 space-y-2">
                  <p className="text-mute">Next available dates in {assign.department}:</p>
                  <div className="flex flex-wrap gap-2">
                    {assign.next_dates.map((nd) => (
                      <button key={`${nd.date}-${nd.doctor_id}`} type="button" className="btn btn-glass !min-h-[36px] text-xs"
                        onClick={() => void runAssignment({ ...form, preferred_date: nd.date })}>
                        {nd.date} · {nd.doctor_name} ({timeIST(nd.first_slot)})
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <button type="button" className="btn btn-glass mt-3 text-sm" onClick={() => { setIdx(STEPS.length - 1); setPhase('interview') }}>Choose another specialization</button>
            </div>
          )}
          {err && <p role="alert" className="text-sm text-crit">{err}</p>}
        </div>
      )}

      {phase === 'confirmed' && bookedInfo && (
        <div className="mt-5 rounded-pane border border-ok/30 bg-ok/10 p-5 text-center" role="status">
          <CheckCircle2 className="mx-auto text-ok" size={40} aria-hidden />
          <h3 className="mt-2 text-xl font-bold">Appointment Confirmed</h3>
          <p className="mt-1 text-sm">{bookedInfo.doctor_name} ({bookedInfo.department})</p>
          <p className="mt-1 text-sm font-semibold">Appointment Code: {bookedInfo.appointment_code}{bookedInfo.token_number ? ` · Token #${bookedInfo.token_number}` : ''}</p>
        </div>
      )}
    </section>
  )
}
