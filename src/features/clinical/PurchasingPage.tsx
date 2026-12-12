import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '@/lib/supabase'

type Sup = { id: string; name: string }
type Item = { id: string; name: string }
type Ord = { id: string; quantity: number; status: string; suppliers: { name: string } | null; inventory_items: { name: string } | null }
const c = 'rounded border bg-transparent p-1'

export default function PurchasingPage() {
  const [sups, setSups] = useState<Sup[]>([])
  const [items, setItems] = useState<Item[]>([])
  const [orders, setOrders] = useState<Ord[]>([])
  const [msg, setMsg] = useState('')
  const load = async () => {
    const s = await supabase.from('suppliers').select('id,name').order('name')
    const i = await supabase.from('inventory_items').select('id,name').order('name')
    const o = await supabase.from('purchase_orders').select('id,quantity,status,suppliers(name),inventory_items(name)').order('created_at', { ascending: false }).limit(50)
    setSups((s.data ?? []) as Sup[]); setItems((i.data ?? []) as Item[]); setOrders((o.data ?? []) as unknown as Ord[])
  }
  useEffect(() => { void load() }, [])
  const rpc = async (args: Record<string, unknown>) => {
    const { error } = await supabase.rpc('order_step', args)
    setMsg(error ? error.message : 'Saved')
    await load()
  }
  const addSup = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const { error } = await supabase.from('suppliers').insert({ name: String(f.get('name')).trim(), phone: f.get('phone') || null, email: f.get('email') || null })
    setMsg(error ? error.message : 'Supplier added')
    await load()
  }
  const order = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    void rpc({ p_supplier: f.get('supplier'), p_item: f.get('item'), p_qty: Number(f.get('qty')) })
  }
  return (
    <main className="mx-auto max-w-3xl space-y-5 p-4">
      <h1 className="text-2xl font-semibold">Suppliers and purchase orders</h1>
      <p role="status">{msg}</p>
      <form onSubmit={addSup} className="flex flex-wrap gap-2">
        <input name="name" required placeholder="Supplier name" className={c} /><input name="phone" placeholder="Phone" className={c} /><input name="email" type="email" placeholder="Email" className={c} /><button className={c}>Add supplier</button>
      </form>
      <form onSubmit={order} className="flex flex-wrap gap-2">
        <select name="supplier" required className={c}>{sups.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        <select name="item" required className={c}>{items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select>
        <input name="qty" type="number" min={1} required placeholder="Qty" className={`${c} w-20`} /><button className={c}>Create order</button>
      </form>
      {orders.length === 0 && <p>No purchase orders yet.</p>}
      {orders.map((o) => (
        <div key={o.id} className="flex flex-wrap items-center gap-2 rounded-xl border p-2">
          <span>{o.inventory_items?.name} x {o.quantity} from {o.suppliers?.name} ({o.status})</span>
          {o.status === 'ordered' && <><button className={c} onClick={() => void rpc({ p_order: o.id })}>Mark received</button><button className={c} onClick={() => void rpc({ p_order: o.id, p_cancel: true })}>Cancel</button></>}
        </div>
      ))}
    </main>
  )
}
