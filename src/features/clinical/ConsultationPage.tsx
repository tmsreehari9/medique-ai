import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AlertTriangle, Plus, Trash2 } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/features/authentication/AuthProvider'
import { Field } from '@/components/ui/Field'
import { emptyVitals, validateVitals, ageFrom, type VitalsInput } from './vitals'

interface Ctx {
  token: { id: string; status: string; token_number: number }
  patient: { id: string; patient_code: string; full_name: string; date_of_birth: string | null; gender: string | null }
  allergies: { id: string; allergen: string; reaction: string | null }[]
  previous: { id: string; date: string; doctor: string; complaint: string | null; diagnoses: string[] }[]
  consultation: { status: string; chief_complaint: string | null; history: string | null; examination: string | null; treatment_plan: string | null; advice: string | null; follow_up_date: string | null } | null
  diagnoses: { description: string; icd_code: string | null }[]
  vitals: Record<string, number | null> | null
  items: { medicine_name: string; dose: string; frequency: string; duration_days: number | null; instructions: string | null }[]
}
interface Item { medicine_name: string; dose: string; frequency: string; duration_days: string; instructions: string }
const ERR: Record<string, string> = { record_final: 'This consultation is finalised and cannot be changed.', complaint_required: 'Enter the chief complaint before finalising.',
  diagnosis_required: 'Add at least one diagnosis before finalising.', token_not_called: 'Call this patient before recording the consultation.', forbidden: 'You are not allowed to open this consultation.' }
const blankItem: Item = { medicine_name: '', dose: '', frequency: '', duration_days: '', instructions: '' }

export default function ConsultationPage() {
  const { tokenId } = useParams(); const { session } = useAuth()
  const [ctx, setCtx] = useState<Ctx | null>(null); const [loading, setLoading] = useState(true); const [fatal, setFatal] = useState<string | null>(null)
  const [f, setF] = useState({ chief_complaint: '', history: '', examination: '', treatment_plan: '', advice: '', follow_up_date: '' })
  const [vit, setVit] = useState<VitalsInput>(emptyVitals); const [dx, setDx] = useState<{ description: string; icd_code: string }[]>([{ description: '', icd_code: '' }])
  const [items, setItems] = useState<Item[]>([]); const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false); const [confirmFinal, setConfirmFinal] = useState(false)
  const [al, setAl] = useState({ allergen: '', reaction: '' })

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('get_consultation_context', { p_token: tokenId })
    if (error || !data) { setFatal('You cannot open this consultation, or it does not exist.'); setLoading(false); return }
    const c = data as Ctx; setCtx(c)
    if (c.consultation) {
      const k = c.consultation
      setF({ chief_complaint: k.chief_complaint ?? '', history: k.history ?? '', examination: k.examination ?? '', treatment_plan: k.treatment_plan ?? '', advice: k.advice ?? '', follow_up_date: k.follow_up_date ?? '' })
    }
    if (c.diagnoses.length) setDx(c.diagnoses.map((d) => ({ description: d.description, icd_code: d.icd_code ?? '' })))
    if (c.vitals) setVit(Object.fromEntries(Object.keys(emptyVitals).map((k) => [k, c.vitals![k] == null ? '' : String(c.vitals![k])])) as unknown as VitalsInput)
    setItems(c.items.map((i) => ({ medicine_name: i.medicine_name, dose: i.dose, frequency: i.frequency, duration_days: i.duration_days?.toString() ?? '', instructions: i.instructions ?? '' })))
    setLoading(false)
  }, [tokenId])
  useEffect(() => { load() }, [load])

  const final = ctx?.consultation?.status === 'final'

  async function save(finalize: boolean) {
    const ve = validateVitals(vit); if (ve) return setMsg({ ok: false, text: ve })
    const rowsBad = items.some((i) => (i.medicine_name || i.dose || i.frequency) && !(i.medicine_name.trim() && i.dose.trim() && i.frequency.trim()))
    if (rowsBad) return setMsg({ ok: false, text: 'Each medicine needs a name, dose and frequency.' })
    if (finalize && !f.chief_complaint.trim()) return setMsg({ ok: false, text: ERR.complaint_required })
    if (finalize && !dx.some((d) => d.description.trim())) return setMsg({ ok: false, text: ERR.diagnosis_required })
    setBusy(true); setMsg(null)
    const { error } = await supabase.rpc('save_consultation', {
      p_token: tokenId, p_data: f, p_diagnoses: dx, p_vitals: vit,
      p_items: items.filter((i) => i.medicine_name.trim()), p_finalize: finalize,
    })
    setBusy(false); setConfirmFinal(false)
    if (error) { const k = Object.keys(ERR).find((x) => error.message.includes(x)); return setMsg({ ok: false, text: k ? ERR[k] : error.code === '23514' ? 'One of the values is outside the allowed range.' : 'Could not save. Please try again.' }) }
    setMsg({ ok: true, text: finalize ? 'Consultation finalised. It is now part of the patient record.' : 'Draft saved' }); load()
  }

  async function addAllergy(e: FormEvent) {
    e.preventDefault()
    if (!ctx || !al.allergen.trim()) return setMsg({ ok: false, text: 'Enter the allergen.' })
    const { error } = await supabase.from('patient_allergies').insert({ patient_id: ctx.patient.id, allergen: al.allergen.trim(), reaction: al.reaction.trim() || null, recorded_by: session?.user.id })
    if (error) return setMsg({ ok: false, text: 'The allergy could not be recorded.' })
    setAl({ allergen: '', reaction: '' }); load()
  }

  if (loading) return <p role="status" className="p-10 text-mute">Opening consultation…</p>
  if (fatal || !ctx) return <main className="mx-auto w-[min(640px,calc(100%-24px))] py-16"><p role="alert" className="text-crit">{fatal}</p><Link className="btn btn-glass mt-4" to="/doctor">Back to my queue</Link></main>

  const age = ageFrom(ctx.patient.date_of_birth); const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const area = (label: string, k: keyof typeof f, rows = 3) => (
    <div><label htmlFor={k} className="mb-1 block text-sm font-medium">{label}</label>
      <textarea id={k} rows={rows} disabled={final} className="field !min-h-0 py-3" value={f[k]} onChange={set(k)} /></div>)
  const vf: [keyof VitalsInput, string][] = [['temperature_c', 'Temp (°C)'], ['pulse_bpm', 'Pulse (/min)'], ['resp_rate', 'Resp (/min)'], ['systolic', 'BP systolic'], ['diastolic', 'BP diastolic'], ['spo2', 'SpO2 (%)'], ['weight_kg', 'Weight (kg)'], ['height_cm', 'Height (cm)']]

  return (
    <main className="mx-auto w-[min(1000px,calc(100%-24px))] py-10">
      <Link to="/doctor" className="text-sm font-semibold text-brand">Back to my queue</Link>
      <h1 className="mt-2 text-3xl font-bold">{ctx.patient.full_name}</h1>
      <p className="text-mute">{ctx.patient.patient_code} · {age != null ? `${age} years` : 'Age not recorded'} · {ctx.patient.gender ?? 'Gender not recorded'} · Token #{ctx.token.token_number}</p>
      {ctx.allergies.length > 0 && <p role="alert" className="mt-4 flex items-start gap-2 rounded-pane bg-warn/15 p-3"><AlertTriangle className="mt-0.5 shrink-0" size={18} aria-hidden /><span><b>Allergies:</b> {ctx.allergies.map((a) => `${a.allergen}${a.reaction ? ` (${a.reaction})` : ''}`).join(', ')}</span></p>}
      {final && <p role="status" className="mt-4 rounded-pane bg-ok/10 p-3 text-ok">Finalised. This record is read-only.</p>}
      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`mt-4 rounded-pane p-3 ${msg.ok ? 'bg-ok/10 text-ok' : 'bg-crit/10 text-crit'}`}>{msg.text}</p>}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="glass space-y-4 rounded-glass p-6"><h2 className="text-xl font-bold">Consultation</h2>
            {area('Chief complaint', 'chief_complaint', 2)}{area('History', 'history')}{area('Examination findings', 'examination')}</section>

          <section className="glass rounded-glass p-6"><h2 className="text-xl font-bold">Vital observations</h2>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">{vf.map(([k, l]) => <Field key={k} label={l} name={k} inputMode="decimal" disabled={final} value={vit[k]} onChange={(e) => setVit({ ...vit, [k]: e.target.value })} />)}</div></section>

          <section className="glass space-y-3 rounded-glass p-6"><h2 className="text-xl font-bold">Diagnosis</h2>
            {dx.map((d, i) => (<div key={i} className="grid gap-2 sm:grid-cols-[1fr_140px_auto]">
              <input aria-label={`Diagnosis ${i + 1}`} disabled={final} className="field" placeholder="Diagnosis" value={d.description} onChange={(e) => setDx(dx.map((x, j) => j === i ? { ...x, description: e.target.value } : x))} />
              <input aria-label={`Code ${i + 1}`} disabled={final} className="field" placeholder="ICD code" value={d.icd_code} onChange={(e) => setDx(dx.map((x, j) => j === i ? { ...x, icd_code: e.target.value } : x))} />
              {!final && dx.length > 1 && <button className="btn btn-glass !px-3" aria-label="Remove diagnosis" onClick={() => setDx(dx.filter((_, j) => j !== i))}><Trash2 size={16} /></button>}</div>))}
            {!final && <button className="btn btn-glass" onClick={() => setDx([...dx, { description: '', icd_code: '' }])}><Plus size={16} aria-hidden /> Add diagnosis</button>}</section>

          <section className="glass space-y-4 rounded-glass p-6"><h2 className="text-xl font-bold">Treatment and advice</h2>{area('Treatment plan', 'treatment_plan')}{area('Advice to patient', 'advice')}
            <Field label="Follow-up date" name="follow_up_date" type="date" disabled={final} value={f.follow_up_date} onChange={set('follow_up_date')} /></section>

          <section className="glass space-y-3 rounded-glass p-6"><h2 className="text-xl font-bold">Prescription</h2>
            <p className="text-sm text-mute">The prescriber is responsible for dose, interactions and allergies. This system does not check them.</p>
            {items.map((it, i) => (<div key={i} className="grid gap-2 rounded-pane border border-mute/20 p-3 sm:grid-cols-5">
              {(['medicine_name', 'dose', 'frequency', 'duration_days', 'instructions'] as (keyof Item)[]).map((k) => (
                <input key={k} aria-label={`${k.replace('_', ' ')} ${i + 1}`} disabled={final} className="field" placeholder={{ medicine_name: 'Medicine', dose: 'Dose', frequency: 'Frequency', duration_days: 'Days', instructions: 'Instructions' }[k]}
                  value={it[k]} inputMode={k === 'duration_days' ? 'numeric' : undefined} onChange={(e) => setItems(items.map((x, j) => j === i ? { ...x, [k]: e.target.value } : x))} />))}
              {!final && <button className="btn btn-glass sm:col-span-5" onClick={() => setItems(items.filter((_, j) => j !== i))}>Remove medicine</button>}</div>))}
            {!final && <button className="btn btn-glass" onClick={() => setItems([...items, blankItem])}><Plus size={16} aria-hidden /> Add medicine</button>}
            {items.length === 0 && final && <p className="text-sm text-mute">No medicines prescribed.</p>}</section>

          {!final && (<div className="flex flex-wrap items-center gap-3">
            <button className="btn btn-glass" disabled={busy} onClick={() => save(false)}>Save draft</button>
            {confirmFinal ? (<span role="alertdialog" aria-label="Confirm finalise" className="flex flex-wrap items-center gap-2 text-sm">Finalised records cannot be edited.
              <button className="btn btn-primary" disabled={busy} onClick={() => save(true)}>{busy ? 'Finalising…' : 'Yes, finalise'}</button><button className="btn btn-glass" onClick={() => setConfirmFinal(false)}>Not yet</button></span>)
              : <button className="btn btn-primary" disabled={busy} onClick={() => setConfirmFinal(true)}>Finalise consultation</button>}</div>)}
        </div>

        <aside className="space-y-6">
          <section className="glass rounded-glass p-6"><h2 className="text-lg font-bold">Previous visits</h2>
            {ctx.previous.length === 0 ? <p className="mt-2 text-sm text-mute">No finalised visits yet.</p> :
              <ul className="mt-2 space-y-3 text-sm">{ctx.previous.map((p) => <li key={p.id}><p className="font-semibold">{new Date(p.date).toLocaleDateString('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' })} · {p.doctor}</p>
                <p className="text-mute">{p.complaint}</p>{p.diagnoses.length > 0 && <p>{p.diagnoses.join('; ')}</p>}</li>)}</ul>}</section>
          <section className="glass rounded-glass p-6"><h2 className="text-lg font-bold">Record an allergy</h2>
            <form onSubmit={addAllergy} className="mt-2 space-y-2" noValidate>
              <input aria-label="Allergen" className="field" placeholder="Allergen" value={al.allergen} onChange={(e) => setAl({ ...al, allergen: e.target.value })} />
              <input aria-label="Reaction" className="field" placeholder="Reaction (optional)" value={al.reaction} onChange={(e) => setAl({ ...al, reaction: e.target.value })} />
              <button className="btn btn-glass w-full">Add allergy</button></form></section>
        </aside>
      </div>
    </main>
  )
}
