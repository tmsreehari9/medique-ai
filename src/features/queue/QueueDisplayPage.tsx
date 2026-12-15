import { useCallback, useEffect, useRef, useState } from 'react'
import { Volume2, VolumeX, RotateCcw } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { formatWait } from '@/lib/wait'
import { announceText, formatTokenAnnouncement, isSpeechSupported, loadVoiceEnabled, saveVoiceEnabled } from '@/lib/voice'

interface Row { doctor_id: string; doctor_name: string; department: string; now_serving: number | null; waiting_count: number; next_tokens: number[]; est_wait_minutes: number }

export default function QueueDisplayPage() {
  const [rows, setRows] = useState<Row[] | null>(null); const [err, setErr] = useState(false); const [at, setAt] = useState<Date | null>(null)
  const [voiceOn, setVoiceOn] = useState(() => loadVoiceEnabled())
  const [lastCall, setLastCall] = useState<string>('')
  const prevServing = useRef<Record<string, number | null> | null>(null)
  const voiceRef = useRef(voiceOn)
  voiceRef.current = voiceOn

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('queue_display')
    if (error) return setErr(true)
    const list = (data as Row[]) ?? []
    setErr(false); setRows(list); setAt(new Date())

    const nextMap: Record<string, number | null> = {}
    const called: Row[] = []
    for (const r of list) {
      nextMap[r.doctor_id] = r.now_serving
      if (prevServing.current && r.now_serving !== null && prevServing.current[r.doctor_id] !== r.now_serving) {
        called.push(r)
      }
    }
    prevServing.current = nextMap
    if (called.length > 0) {
      const msg = called.map((r) => formatTokenAnnouncement({ tokenNumber: r.now_serving!, doctorName: r.doctor_name, department: r.department })).join(' ')
      setLastCall(msg)
      if (voiceRef.current) announceText(msg)
    }
  }, [])
  // The public screen has no login, so it refreshes by polling. Staff screens use Realtime.
  useEffect(() => {
    load(); const id = setInterval(() => { if (!document.hidden) load() }, 5000); return () => clearInterval(id)
  }, [load])

  const toggleVoice = () => {
    const next = !voiceOn
    setVoiceOn(next)
    saveVoiceEnabled(next)
    if (next) announceText(lastCall || 'Voice call announcements enabled.')
  }

  return (
    <main className="mx-auto w-[min(1120px,calc(100%-24px))] py-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-4xl font-bold">Live queue</h1>
          <p className="mt-1 text-mute" aria-live="polite">{at ? `Updated ${at.toLocaleTimeString('en-IN', { timeStyle: 'medium', timeZone: 'Asia/Kolkata' })}. Waiting times are estimates.` : 'Loading…'}</p>
        </div>
        {isSpeechSupported() && (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={toggleVoice} aria-pressed={voiceOn} className={`btn ${voiceOn ? 'btn-primary' : 'btn-glass'}`}>
              {voiceOn ? <Volume2 size={18} aria-hidden /> : <VolumeX size={18} aria-hidden />}
              {voiceOn ? 'Voice call: On' : 'Enable voice call'}
            </button>
            {lastCall && (
              <button type="button" onClick={() => announceText(lastCall)} className="btn btn-glass">
                <RotateCcw size={18} aria-hidden /> Repeat
              </button>
            )}
          </div>
        )}
      </div>
      {lastCall && <p className="mt-3 rounded-pane bg-brand/10 px-4 py-2 text-sm text-brand" aria-live="polite">Last call: {lastCall}</p>}
      {err && <p role="alert" className="mt-4 text-crit">The queue could not be refreshed. Retrying.</p>}
      {rows && rows.length === 0 && <p className="glass mt-6 rounded-glass p-6 text-mute">No tokens have been issued today.</p>}
      <ul className="mt-6 grid gap-4 md:grid-cols-2">
        {(rows ?? []).map((r) => (
          <li key={r.doctor_id} className="glass rounded-glass p-6">
            <h2 className="text-xl font-bold">{r.doctor_name}</h2><p className="text-sm text-mute">{r.department}</p>
            <div className="mt-4 flex items-end justify-between">
              <div><p className="text-sm text-mute">Now serving</p><p className="font-display text-6xl font-bold text-brand">{r.now_serving ?? '–'}</p></div>
              <div className="text-right"><p className="text-sm text-mute">Waiting</p><p className="font-display text-3xl font-bold">{r.waiting_count}</p></div>
            </div>
            {r.next_tokens.length > 0 && <p className="mt-3 text-sm">Next: {r.next_tokens.map((n) => `#${n}`).join(', ')}</p>}
            <p className="mt-1 text-sm text-mute">New arrivals: {formatWait(r.est_wait_minutes)}</p>
          </li>))}
      </ul>
    </main>
  )
}
