import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '@/lib/supabase'

type Ward = { id: string; name: string; category: string; is_active: boolean }
type Bed = { id: string; ward_id: string; label: string }
const c = 'rounded border bg-transparent p-1'
const cats = ['general', 'private', 'icu', 'emergency']

export default function WardsPage() {
  const [wards, setWards] = useState<Ward[]>([])
  const [beds, setBeds] = useState<Bed[]>([])
  const [busy, setBusy] = useState<Set<string>>(new Set())
  const [msg, setMsg] = useState('')
  const load = async () => {
    const w = await supabase.from('wards').select('*').order('name')
    const b = await supabase.from('beds').select('id,ward_id,label').order('label')
    const a = await supabase.from('admissions').select('bed_id').is('discharged_at', null)
    setWards((w.data ?? []) as Ward[]); setBeds((b.data ?? []) as Bed[])
    setBusy(new Set((a.data ?? []).map((x: { bed_id: string }) => x.bed_id)))
  }
  useEffect(() => { void load() }, [])
  const done = async (error: { message: string } | null, ok: string) => { setMsg(error ? error.message : ok); await load() }
  const addWard = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const f = new FormData(e.currentTarget)
    await done((await supabase.from('wards').insert({ name: String(f.get('name')).trim(), category: f.get('category') })).error, 'Ward added')
  }
  const addBed = (wardId: string) => async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); const form = e.currentTarget
    await done((await supabase.from('beds').insert({ ward_id: wardId, label: String(new FormData(form).get('label')).trim() })).error, 'Bed added')
    form.reset()
  }
  const renameWard = async (w: Ward) => {
    const name = window.prompt('New ward name', w.name)?.trim()
    if (name) await done((await supabase.from('wards').update({ name }).eq('id', w.id)).error, 'Ward renamed')
  }
  const toggleWard = async (w: Ward) => { await done((await supabase.from('wards').update({ is_active: !w.is_active }).eq('id', w.id)).error, w.is_active ? 'Ward deactivated' : 'Ward activated') }
  const removeBed = async (id: string) => {
    if (!window.confirm('Remove this bed?')) return
    const { error, count } = await supabase.from('beds').delete({ count: 'exact' }).eq('id', id)
    await done(error ?? (count === 0 ? { message: 'This bed has admission history and cannot be removed.' } : null), 'Bed removed')
  }
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4">
      <h1 className="text-2xl font-semibold">Wards and beds</h1>
      <p>{beds.length - busy.size} of {beds.length} beds free</p>
      <form onSubmit={addWard} className="flex gap-2"><input name="name" required placeholder="Ward name" className={c} /><select name="category" className={c}>{cats.map((x) => <option key={x}>{x}</option>)}</select><button className={c}>Add ward</button></form>
      <p role="status">{msg}</p>
      {wards.length === 0 && <p>No wards yet.</p>}
      {wards.map((w) => (
        <section key={w.id} className="space-y-2 rounded-xl border p-3">
          <h2 className="flex flex-wrap items-center gap-2 font-medium">{w.name} ({w.category}){w.is_active ? '' : ' (inactive)'}<button className={c} onClick={() => void renameWard(w)}>Rename</button><button className={c} onClick={() => void toggleWard(w)}>{w.is_active ? 'Deactivate' : 'Activate'}</button></h2>
          <div className="flex flex-wrap gap-2">
            {beds.filter((b) => b.ward_id === w.id).map((b) => (
              <span key={b.id} className="flex items-center gap-1 rounded border px-2 py-1 text-sm">{b.label}: {busy.has(b.id) ? 'occupied' : 'free'}
                {!busy.has(b.id) && <button aria-label={`Remove bed ${b.label}`} onClick={() => void removeBed(b.id)}>×</button>}</span>
            ))}
          </div>
          <form onSubmit={addBed(w.id)} className="flex gap-2"><input name="label" required placeholder="Bed label (e.g. B-01)" className={c} /><button className={c}>Add bed</button></form>
        </section>
      ))}
    </main>
  )
}
