import { useEffect, useState } from 'react'
import { FileText } from 'lucide-react'
import { supabase } from '@/lib/supabase'

interface Rec { id: string; finalized_at: string; chief_complaint: string | null; treatment_plan: string | null; advice: string | null; follow_up_date: string | null
  doctors: { full_name: string } | null; diagnoses: { description: string; position: number }[]
  prescriptions: { prescription_items: { id: string; medicine_name: string; dose: string; frequency: string; duration_days: number | null; instructions: string | null; position: number }[] }[] }

export default function PatientRecords() {
  const [rows, setRows] = useState<Rec[] | null>(null); const [err, setErr] = useState(false)
  useEffect(() => {
    supabase.from('consultations').select('id,finalized_at,chief_complaint,treatment_plan,advice,follow_up_date,doctors(full_name),diagnoses(description,position),prescriptions(prescription_items(id,medicine_name,dose,frequency,duration_days,instructions,position))')
      .eq('status', 'final').order('finalized_at', { ascending: false }).limit(20)
      .then(({ data, error }) => { if (error) setErr(true); setRows((data as unknown as Rec[]) ?? []) })
  }, [])
  return (
    <section className="glass mt-6 rounded-glass p-6" aria-labelledby="rec">
      <h2 id="rec" className="flex items-center gap-2 text-2xl font-bold"><FileText aria-hidden /> Consultations and prescriptions</h2>
      {err && <p role="alert" className="mt-3 text-crit">Your records could not be loaded.</p>}
      {!rows ? <p role="status" className="mt-3 text-mute">Loading…</p> : rows.length === 0 ? <p className="mt-3 text-mute">Completed consultations will appear here after your doctor finalises them.</p> : (
        <ul className="mt-4 space-y-4">{rows.map((r) => (
          <li key={r.id} className="rounded-pane border border-mute/20 p-4 text-sm">
            <p className="font-semibold">{new Date(r.finalized_at).toLocaleDateString('en-IN', { dateStyle: 'long', timeZone: 'Asia/Kolkata' })} · {r.doctors?.full_name}</p>
            {r.chief_complaint && <p className="mt-1 text-mute">Reason: {r.chief_complaint}</p>}
            {r.diagnoses.length > 0 && <p className="mt-1">Diagnosis: {[...r.diagnoses].sort((a, b) => a.position - b.position).map((d) => d.description).join('; ')}</p>}
            {r.treatment_plan && <p className="mt-1">Treatment: {r.treatment_plan}</p>}
            {r.advice && <p className="mt-1">Advice: {r.advice}</p>}
            {(r.prescriptions[0]?.prescription_items.length ?? 0) > 0 && (<div className="mt-2"><p className="font-semibold">Medicines</p>
              <ul className="list-disc pl-5">{[...r.prescriptions[0].prescription_items].sort((a, b) => a.position - b.position).map((i) => <li key={i.id}>{i.medicine_name}, {i.dose}, {i.frequency}{i.duration_days ? `, ${i.duration_days} days` : ''}{i.instructions ? `. ${i.instructions}` : ''}</li>)}</ul></div>)}
            {r.follow_up_date && <p className="mt-2 font-semibold text-brand">Follow-up: {r.follow_up_date}</p>}
          </li>))}</ul>)}
    </section>
  )
}
