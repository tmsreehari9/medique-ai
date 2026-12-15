import { useEffect, useRef, useState } from 'react'
import { Mic, MicOff, PhoneOff, Volume2 } from 'lucide-react'
import { timeIST } from '@/lib/slug'
import { announceText, isSpeechSupported } from '@/lib/voice'

interface Dept { id: string; name: string }
interface Doc { id: string; full_name: string; specialization: string | null }
interface Slot { slot_start: string; slot_end: string }

interface Props {
  depts: Dept[]
  docs: Doc[]
  slots: Slot[] | null
  dept: string
  doc: string
  date: string
  slot: Slot | null
  reason: string
  busy: boolean
  today: string
  tomorrow: string
  maxDate: string
  onDept: (id: string) => void
  onDoc: (id: string) => void
  onDate: (d: string) => void
  onSlot: (s: Slot | null) => void
  onReason: (r: string) => void
  onConfirm: () => void
  onClose: () => void
}

interface SpeechRecLike {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

function getSpeechRec(): (new () => SpeechRecLike) | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { SpeechRecognition?: new () => SpeechRecLike; webkitSpeechRecognition?: new () => SpeechRecLike }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

export default function VoiceBookingCall(p: Props) {
  const [filter, setFilter] = useState('')
  const [listening, setListening] = useState(false)
  const recRef = useRef<SpeechRecLike | null>(null)
  const lastSpokenStep = useRef<string>('')

  const stage = !p.dept ? 'dept' : !p.doc ? 'doc' : p.slots === null ? 'loading_slots' : !p.slot ? 'slot' : 'confirm'
  const deptName = p.depts.find((d) => d.id === p.dept)?.name ?? ''
  const docName = p.docs.find((d) => d.id === p.doc)?.full_name ?? ''

  const promptText =
    stage === 'dept' ? 'Welcome to Lifecare Hospital. Which department would you like to visit?' :
    stage === 'doc' ? `You selected ${deptName}. Which doctor would you like to see?` :
    stage === 'loading_slots' ? `Checking available times for ${docName}.` :
    stage === 'slot' ? (p.slots && p.slots.length > 0 ? `Please select a date and an available time slot with ${docName}.` : `No times are open on ${p.date}. Please choose another date.`) :
    `You selected ${timeIST(p.slot!.slot_start)} with ${docName}. Type a reason if you have one, or tap Confirm booking.`

  useEffect(() => {
    const key = `${stage}:${p.dept}:${p.doc}:${p.date}:${p.slots?.length ?? -1}`
    if (lastSpokenStep.current === key) return
    lastSpokenStep.current = key
    if (isSpeechSupported()) announceText(promptText, { chime: stage === 'dept' })
  }, [stage, promptText, p.dept, p.doc, p.date, p.slots?.length])

  useEffect(() => () => { recRef.current?.stop(); if (isSpeechSupported()) window.speechSynthesis.cancel() }, [])

  const applyVoiceText = (spoken: string) => {
    const q = spoken.trim().toLowerCase()
    if (!q) return
    if (stage === 'dept') {
      const m = p.depts.find((d) => d.name.toLowerCase().includes(q) || q.includes(d.name.toLowerCase()))
      if (m) { p.onDept(m.id); setFilter(''); return }
      setFilter(spoken.trim())
    } else if (stage === 'doc') {
      const m = p.docs.find((d) => d.full_name.toLowerCase().includes(q) || q.includes(d.full_name.toLowerCase().replace(/^dr\.?\s*/i, '')))
      if (m) { p.onDoc(m.id); setFilter(''); return }
      setFilter(spoken.trim())
    } else if (stage === 'slot' && p.slots) {
      if (q.includes('tomorrow')) { p.onDate(p.tomorrow); return }
      if (q.includes('today')) { p.onDate(p.today); return }
      const m = p.slots.find((s) => timeIST(s.slot_start).toLowerCase().includes(q))
      if (m) p.onSlot(m)
    } else if (stage === 'confirm') {
      if (q === 'confirm' || q === 'book' || q === 'yes') { p.onConfirm(); return }
      p.onReason(spoken.trim())
    }
  }

  const toggleMic = () => {
    if (listening) { recRef.current?.stop(); setListening(false); return }
    const Ctor = getSpeechRec()
    if (!Ctor) return
    const rec = new Ctor()
    rec.lang = 'en-IN'
    rec.interimResults = false
    rec.maxAlternatives = 1
    rec.onresult = (e) => {
      const txt = e.results?.[0]?.[0]?.transcript ?? ''
      applyVoiceText(txt)
    }
    rec.onerror = () => setListening(false)
    rec.onend = () => setListening(false)
    recRef.current = rec
    setListening(true)
    rec.start()
  }

  const qLower = filter.trim().toLowerCase()
  const filteredDepts = qLower ? p.depts.filter((d) => d.name.toLowerCase().includes(qLower)) : p.depts
  const filteredDocs = qLower ? p.docs.filter((d) => d.full_name.toLowerCase().includes(qLower)) : p.docs

  return (
    <section className="glass mt-6 rounded-glass border border-brand/30 p-6" aria-label="Voice booking call">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand">Booking Call Active</p>
          <p className="mt-1 text-base font-semibold" aria-live="polite">{promptText}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isSpeechSupported() && (
            <button type="button" className="btn btn-glass !min-h-[38px] text-sm" onClick={() => announceText(promptText, { chime: false })}>
              <Volume2 size={16} aria-hidden /> Repeat
            </button>
          )}
          {getSpeechRec() && (
            <button type="button" className={`btn !min-h-[38px] text-sm ${listening ? 'btn-primary' : 'btn-glass'}`} onClick={toggleMic} aria-pressed={listening}>
              {listening ? <MicOff size={16} aria-hidden /> : <Mic size={16} aria-hidden />}
              {listening ? 'Listening…' : 'Speak'}
            </button>
          )}
          <button type="button" className="btn btn-glass !min-h-[38px] text-sm text-crit" onClick={p.onClose}>
            <PhoneOff size={16} aria-hidden /> End call
          </button>
        </div>
      </div>

      {stage === 'dept' && (
        <div className="mt-4 space-y-3">
          <input className="field" placeholder="Type department name or tap an option below…" aria-label="Search department" value={filter} onChange={(e) => setFilter(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            {filteredDepts.map((d) => (
              <button key={d.id} type="button" className="btn btn-glass !min-h-[38px] text-sm" onClick={() => { p.onDept(d.id); setFilter('') }}>{d.name}</button>
            ))}
          </div>
        </div>
      )}

      {stage === 'doc' && (
        <div className="mt-4 space-y-3">
          <div className="flex gap-2">
            <input className="field" placeholder="Type doctor name or tap an option below…" aria-label="Search doctor" value={filter} onChange={(e) => setFilter(e.target.value)} />
            <button type="button" className="btn btn-glass text-sm" onClick={() => { p.onDept(''); setFilter('') }}>Change dept</button>
          </div>
          <div className="flex flex-wrap gap-2">
            {filteredDocs.map((d) => (
              <button key={d.id} type="button" className="btn btn-glass !min-h-[38px] text-sm" onClick={() => { p.onDoc(d.id); setFilter('') }}>{d.full_name}</button>
            ))}
          </div>
        </div>
      )}

      {stage === 'slot' && (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={`btn !min-h-[36px] text-sm ${p.date === p.today ? 'btn-primary' : 'btn-glass'}`} onClick={() => p.onDate(p.today)}>Today</button>
            <button type="button" className={`btn !min-h-[36px] text-sm ${p.date === p.tomorrow ? 'btn-primary' : 'btn-glass'}`} onClick={() => p.onDate(p.tomorrow)}>Tomorrow</button>
            <input type="date" aria-label="Appointment date" className="field max-w-[180px]" min={p.today} max={p.maxDate} value={p.date} onChange={(e) => p.onDate(e.target.value)} />
            <button type="button" className="btn btn-glass !min-h-[36px] text-sm" onClick={() => p.onDoc('')}>Change doctor</button>
          </div>
          {p.slots && p.slots.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {p.slots.map((s) => (
                <button key={s.slot_start} type="button" className="btn btn-glass !min-h-[38px] text-sm" onClick={() => p.onSlot(s)}>{timeIST(s.slot_start)}</button>
              ))}
            </div>
          )}
        </div>
      )}

      {stage === 'confirm' && p.slot && (
        <div className="mt-4 space-y-3">
          <input className="field" placeholder="Type reason for visit (optional)…" aria-label="Reason for visit" maxLength={200} value={p.reason} onChange={(e) => p.onReason(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" disabled={p.busy} onClick={p.onConfirm}>{p.busy ? 'Booking…' : `Confirm ${timeIST(p.slot.slot_start)}`}</button>
            <button type="button" className="btn btn-glass text-sm" onClick={() => p.onSlot(null)}>Change time</button>
          </div>
        </div>
      )}
    </section>
  )
}
