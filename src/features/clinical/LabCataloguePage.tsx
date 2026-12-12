import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '@/lib/supabase'

type T = { id: string; name: string; kind: string; price: number; is_active: boolean }
const c = 'rounded border bg-transparent p-1'

export default function LabCataloguePage() {
  const [rows, setRows] = useState<T[]>([])
  const [msg, setMsg] = useState('')
  const load = async () => {
    const { data, error } = await supabase.from('lab_tests').select('*').order('name')
    if (error) setMsg(error.message)
    else setRows(data as T[])
  }
  useEffect(() => { void load() }, [])
  const add = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = e.currentTarget; const f = new FormData(form)
    const { error } = await supabase.from('lab_tests').insert({ name: String(f.get('name')).trim(), kind: f.get('kind'), price: Number(f.get('price')) })
    setMsg(error ? error.message : 'Test added')
    if (!error) form.reset()
    await load()
  }
  const toggle = async (t: T) => {
    const { error } = await supabase.from('lab_tests').update({ is_active: !t.is_active }).eq('id', t.id)
    setMsg(error ? error.message : 'Updated')
    await load()
  }
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4">
      <h1 className="text-2xl font-semibold">Test catalogue</h1>
      <form onSubmit={add} className="flex flex-wrap gap-2">
        <input name="name" required placeholder="Test name" className={c} />
        <select name="kind" className={c}><option value="lab">Lab</option><option value="radiology">Radiology</option></select>
        <input name="price" type="number" min={0} step="0.01" required placeholder="₹ price" className={`${c} w-24`} /><button className={c}>Add test</button>
      </form>
      <p role="status">{msg}</p>
      {rows.length === 0 && <p>No tests yet.</p>}
      {rows.map((t) => (
        <div key={t.id} className="flex flex-wrap items-center gap-2 rounded-xl border p-2">
          <span className="flex-1">{t.name} ({t.kind}), ₹{Number(t.price).toFixed(2)} {t.is_active ? '' : '(inactive)'}</span>
          <button className={c} onClick={() => void toggle(t)}>{t.is_active ? 'Deactivate' : 'Activate'}</button>
        </div>
      ))}
    </main>
  )
}
