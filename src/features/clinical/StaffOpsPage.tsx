import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '@/lib/supabase'

type Item = { id: string; name: string; category: string; quantity: number; reorder_level: number }
type Leave = { id: string; from_date: string; to_date: string; reason: string; status: string }
const c = 'rounded border bg-transparent p-1'
const cats = ['equipment', 'consumable', 'surgical', 'device', 'general']

export default function StaffOpsPage() {
  const [items, setItems] = useState<Item[]>([])
  const [leaves, setLeaves] = useState<Leave[]>([])
  const [msg, setMsg] = useState('')
  const load = async () => {
    const i = await supabase.from('inventory_items').select('*').order('name')
    const l = await supabase.from('leave_requests').select('*').order('created_at', { ascending: false }).limit(50)
    setItems((i.data ?? []) as Item[]); setLeaves((l.data ?? []) as Leave[])
  }
  useEffect(() => { void load() }, [])
  const rpc = async (fn: string, args: Record<string, unknown>) => {
    const { error } = await supabase.rpc(fn, args)
    setMsg(error ? error.message : 'Saved')
    await load()
  }
  const fd = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string> }
  return (
    <main className="mx-auto max-w-3xl space-y-6 p-4">
      <h1 className="text-2xl font-semibold">Inventory and leave</h1>
      <p role="status">{msg}</p>
      <section className="space-y-2">
        <h2 className="text-xl">Inventory</h2>
        <form onSubmit={async (e) => { const f = fd(e); const { error } = await supabase.from('inventory_items').insert({ name: f.name, category: f.category, reorder_level: Number(f.level) }); setMsg(error ? error.message : 'Item added'); await load() }} className="flex flex-wrap gap-2">
          <input name="name" required placeholder="Item" className={c} />
          <select name="category" className={c}>{cats.map((x) => <option key={x}>{x}</option>)}</select>
          <input name="level" type="number" min={0} defaultValue={0} aria-label="Reorder level" className={`${c} w-20`} />
          <button className={c}>Add item</button>
        </form>
        {items.length === 0 && <p>No inventory items visible to your role.</p>}
        {items.map((it) => (
          <form key={it.id} onSubmit={(e) => { const f = fd(e); void rpc('inventory_step', { p_item: it.id, p_change: Number(f.change), p_note: f.note || null }) }} className="flex flex-wrap items-center gap-2 rounded-xl border p-2">
            <span>{it.name} ({it.category}): {it.quantity}{it.quantity <= it.reorder_level ? ' LOW STOCK' : ''}</span>
            <input name="change" type="number" required placeholder="+/- qty" className={`${c} w-24`} />
            <input name="note" placeholder="Note" className={c} /><button className={c}>Adjust</button>
          </form>
        ))}
      </section>
      <section className="space-y-2">
        <h2 className="text-xl">Leave</h2>
        <form onSubmit={(e) => { const f = fd(e); void rpc('leave_step', { p_from: f.from, p_to: f.to, p_reason: f.reason }) }} className="flex flex-wrap gap-2">
          <input name="from" type="date" required aria-label="From" className={c} /><input name="to" type="date" required aria-label="To" className={c} />
          <input name="reason" required placeholder="Reason" className={c} /><button className={c}>Apply</button>
        </form>
        {leaves.length === 0 && <p>No leave requests.</p>}
        {leaves.map((l) => (
          <div key={l.id} className="flex flex-wrap gap-2 rounded-xl border p-2">
            <span>{l.from_date} to {l.to_date}: {l.reason} ({l.status})</span>
            {l.status === 'pending' && <><button className={c} onClick={() => void rpc('leave_step', { p_id: l.id, p_approve: true })}>Approve</button><button className={c} onClick={() => void rpc('leave_step', { p_id: l.id, p_approve: false })}>Reject</button></>}
          </div>
        ))}
      </section>
    </main>
  )
}
