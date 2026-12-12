import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

type Item = { medicine: string; dose: string; frequency: string; days: number | null; instructions: string | null }
type Rx = { id: string; patient_code: string; issued: string; items: Item[] | null }

export default function PrescriptionsPage() {
  const [rows, setRows] = useState<Rx[]>([])
  const [msg, setMsg] = useState('')
  const load = async () => {
    const { data, error } = await supabase.rpc('pharmacy_queue')
    if (error) setMsg(error.message)
    else setRows(data as Rx[])
  }
  useEffect(() => { void load() }, [])
  const done = async (id: string) => {
    if (!window.confirm('Mark this prescription as dispensed?')) return
    const { error } = await supabase.rpc('mark_dispensed', { p_prescription: id })
    setMsg(error ? error.message : 'Marked as dispensed')
    await load()
  }
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4">
      <h1 className="text-2xl font-semibold">Prescriptions to dispense</h1>
      <p className="text-sm">Finalised in the last 7 days. Check dose, interactions and allergies with the prescriber if unsure. Record stock use on the Pharmacy screen.</p>
      <p role="status">{msg}</p>
      {rows.length === 0 && <p>No prescriptions waiting.</p>}
      {rows.map((r) => (
        <section key={r.id} className="space-y-1 rounded-xl border p-3">
          <p className="font-medium">{r.patient_code}, {new Date(r.issued).toLocaleDateString()}</p>
          {(r.items ?? []).map((i, k) => <p key={k}>{i.medicine}: {i.dose}, {i.frequency}{i.days ? `, ${i.days} days` : ''}{i.instructions ? ` (${i.instructions})` : ''}</p>)}
          <button className="rounded border p-1" onClick={() => void done(r.id)}>Mark dispensed</button>
        </section>
      ))}
    </main>
  )
}
