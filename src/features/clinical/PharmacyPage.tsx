import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '@/lib/supabase'

type Med = { id: string; name: string; medicine_batches: { quantity: number; expiry: string }[] }

export default function PharmacyPage() {
  const [meds, setMeds] = useState<Med[]>([])
  const [msg, setMsg] = useState('')
  const load = async () => {
    const { data, error } = await supabase.from('medicines').select('id,name,medicine_batches(quantity,expiry)').order('name')
    if (error) setMsg(error.message)
    else setMeds(data as Med[])
  }
  useEffect(() => { void load() }, [])
  const today = new Date().toISOString().slice(0, 10)
  const stock = (m: Med) => m.medicine_batches.filter((b) => b.expiry > today).reduce((s, b) => s + b.quantity, 0)
  const addMed = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const name = String(new FormData(e.currentTarget).get('name')).trim()
    const { error } = await supabase.from('medicines').insert({ name })
    setMsg(error ? error.message : 'Medicine added')
    e.currentTarget.reset()
    await load()
  }
  const move = (id: string, receive: boolean) => async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const args: Record<string, unknown> = { p_medicine: id, p_qty: Number(f.get('qty')) }
    if (receive) { args.p_batch = f.get('batch'); args.p_expiry = f.get('expiry') }
    const { error } = await supabase.rpc('move_stock', args)
    setMsg(error ? error.message : receive ? 'Stock received' : 'Dispensed')
    await load()
  }
  const c = 'rounded border bg-transparent p-1'
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4">
      <h1 className="text-2xl font-semibold">Pharmacy</h1>
      <form onSubmit={addMed} className="flex gap-2"><input name="name" required placeholder="New medicine name" className={`${c} flex-1`} /><button className={c}>Add</button></form>
      <p role="status">{msg}</p>
      {meds.length === 0 && <p>No medicines yet.</p>}
      {meds.map((m) => (
        <section key={m.id} className="space-y-2 rounded-xl border p-3">
          <p className="font-medium">{m.name}: {stock(m)} in stock (unexpired)</p>
          <form onSubmit={move(m.id, true)} className="flex flex-wrap gap-2">
            <input name="batch" required placeholder="Batch no." className={c} />
            <input name="expiry" type="date" min={today} required aria-label="Expiry" className={c} />
            <input name="qty" type="number" min={1} required placeholder="Qty" className={`${c} w-20`} />
            <button className={c}>Receive</button>
          </form>
          <form onSubmit={move(m.id, false)} className="flex gap-2">
            <input name="qty" type="number" min={1} max={stock(m) || 1} required placeholder="Qty" className={`${c} w-20`} />
            <button className={c}>Dispense</button>
          </form>
        </section>
      ))}
    </main>
  )
}
