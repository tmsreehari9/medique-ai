import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/features/authentication/AuthProvider'

type Cons = { id: string; chief_complaint: string | null; finalized_at: string; patients: { full_name: string; patient_code: string } | null; consultation_addenda: { id: string; note: string; created_at: string }[] }

export default function AddendaPage() {
  const { session } = useAuth()
  const [rows, setRows] = useState<Cons[]>([])
  const [msg, setMsg] = useState('')
  const load = async () => {
    if (!session) return
    const { data: actingId } = await supabase.rpc('acting_doctor_id')
    let q = supabase.from('consultations')
      .select('id,chief_complaint,finalized_at,patients(full_name,patient_code),doctors!inner(user_id),consultation_addenda(id,note,created_at)')
      .eq('status', 'final').order('finalized_at', { ascending: false }).limit(30)
    q = actingId ? q.eq('doctor_id', actingId as string) : q.eq('doctors.user_id', session.user.id)
    const { data, error } = await q
    if (error) setMsg(error.message)
    else setRows(data as unknown as Cons[])
  }
  useEffect(() => { void load() }, [session])
  const add = (id: string) => async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget
    if (!window.confirm('Sign and add this addendum? It cannot be edited or removed.')) return
    const { error } = await supabase.rpc('add_addendum', { p_consultation: id, p_note: new FormData(form).get('note') })
    setMsg(error ? error.message : 'Addendum added')
    if (!error) form.reset()
    await load()
  }
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4">
      <h1 className="text-2xl font-semibold">Corrections to finalised consultations</h1>
      <p className="text-sm">The original record is never changed. An addendum is added beside it, signed with your account and the time, and cannot be edited or removed.</p>
      <p role="status">{msg}</p>
      {rows.length === 0 && <p>No finalised consultations yet.</p>}
      {rows.map((r) => (
        <section key={r.id} className="space-y-2 rounded-xl border p-3">
          <p className="font-medium">{r.patients?.full_name} ({r.patients?.patient_code}), {new Date(r.finalized_at).toLocaleDateString()}: {r.chief_complaint}</p>
          {r.consultation_addenda.map((a) => <p key={a.id} className="text-sm"><span className="opacity-70">Addendum {new Date(a.created_at).toLocaleString()}:</span> {a.note}</p>)}
          <form onSubmit={add(r.id)} className="flex gap-2"><input name="note" required placeholder="Addendum" className="flex-1 rounded border bg-transparent p-1" /><button className="rounded border p-1">Sign and add</button></form>
        </section>
      ))}
    </main>
  )
}
