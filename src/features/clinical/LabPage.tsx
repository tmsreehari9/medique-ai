import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '@/lib/supabase'

type Order = { id: string; kind: string; test_name: string; status: string; result: string | null; patients: { patient_code: string } | null }

export default function LabPage() {
  const [rows, setRows] = useState<Order[]>([])
  const [msg, setMsg] = useState('')
  const [tests, setTests] = useState<{ name: string; kind: string }[]>([])
  const [kind, setKind] = useState('lab')
  const load = async () => {
    const { data, error } = await supabase.from('lab_orders').select('id,kind,test_name,status,result,patients(patient_code)').order('created_at', { ascending: false }).limit(50)
    if (error) setMsg(error.message)
    else setRows(data as unknown as Order[])
  }
  useEffect(() => {
    void load()
    void (async () => { const { data } = await supabase.from('lab_tests').select('name,kind').eq('is_active', true).order('name'); setTests((data ?? []) as { name: string; kind: string }[]) })()
  }, [])
  const step = async (args: Record<string, string>) => {
    const { error } = await supabase.rpc('lab_step', args)
    setMsg(error ? error.message : 'Saved')
    await load()
  }
  const submit = (id?: string) => (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>
    void step(id ? { p_id: id, p_result: f.result } : { p_patient_code: f.code, p_kind: f.kind, p_test: f.test })
  }
  const input = 'rounded border bg-transparent p-2'
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4">
      <h1 className="text-2xl font-semibold">Laboratory and radiology</h1>
      <form onSubmit={submit()} className="flex flex-wrap gap-2">
        <input name="code" required placeholder="Patient ID (LC-000001)" className={input} />
        <select name="kind" value={kind} onChange={(e) => setKind(e.target.value)} className={input}><option value="lab">Lab</option><option value="radiology">Radiology</option></select>
        <select name="test" required className={input}>{tests.filter((t) => t.kind === kind).map((t) => <option key={t.name}>{t.name}</option>)}</select>
        <button className={input}>Request test</button>
      </form>
      <p role="status">{msg}</p>
      {rows.length === 0 && <p>No test requests yet.</p>}
      {rows.map((o) => (
        <section key={o.id} className="space-y-2 rounded-xl border p-3">
          <p>{o.patients?.patient_code ?? 'Patient'}: {o.test_name} ({o.kind}, {o.status})</p>
          {o.result && <p className="whitespace-pre-wrap">{o.result}</p>}
          {o.status === 'requested' && <form onSubmit={submit(o.id)} className="flex gap-2"><input name="result" required aria-label="Result" className={`${input} flex-1`} /><button className={input}>Save result</button></form>}
          {o.status === 'resulted' && <button onClick={() => void step({ p_id: o.id })} className={input}>Publish result</button>}
        </section>
      ))}
    </main>
  )
}
