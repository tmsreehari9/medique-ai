import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '@/lib/supabase'

type Adm = { id: string; patients: { patient_code: string; full_name: string } | null; beds: { label: string; wards: { name: string } | null } | null }
type Note = { id: string; admission_id: string; note: string; created_at: string }

export default function NursingPage() {
  const [adms, setAdms] = useState<Adm[]>([])
  const [notes, setNotes] = useState<Note[]>([])
  const [msg, setMsg] = useState('')
  const load = async () => {
    const a = await supabase.from('admissions').select('id,patients(patient_code,full_name),beds(label,wards(name))').is('discharged_at', null)
    const n = await supabase.from('nursing_notes').select('id,admission_id,note,created_at').order('created_at', { ascending: false }).limit(200)
    if (a.error || n.error) setMsg((a.error ?? n.error)?.message ?? '')
    setAdms((a.data ?? []) as unknown as Adm[]); setNotes((n.data ?? []) as Note[])
  }
  useEffect(() => { void load() }, [])
  const add = (id: string) => async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    const { error } = await supabase.rpc('add_nursing_note', { p_admission: id, p_note: new FormData(form).get('note') })
    setMsg(error ? error.message : 'Note added')
    if (!error) form.reset()
    await load()
  }
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4">
      <h1 className="text-2xl font-semibold">Nursing notes</h1>
      <p className="text-sm">Notes cannot be edited or deleted once saved. Add a new note to correct an earlier one.</p>
      <p role="status">{msg}</p>
      {adms.length === 0 && <p>No current inpatients.</p>}
      {adms.map((a) => (
        <section key={a.id} className="space-y-2 rounded-xl border p-3">
          <p className="font-medium">{a.patients?.full_name} ({a.patients?.patient_code}), {a.beds?.wards?.name} {a.beds?.label}</p>
          <form onSubmit={add(a.id)} className="flex gap-2"><input name="note" required placeholder="New note" className="flex-1 rounded border bg-transparent p-1" /><button className="rounded border p-1">Add note</button></form>
          {notes.filter((n) => n.admission_id === a.id).map((n) => <p key={n.id} className="text-sm"><span className="opacity-70">{new Date(n.created_at).toLocaleString()}</span> {n.note}</p>)}
        </section>
      ))}
    </main>
  )
}
