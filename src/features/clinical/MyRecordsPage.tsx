import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

type Lab = { id: string; kind: string; test_name: string; result: string | null; created_at: string }
type Inv = { id: string; status: string; created_at: string; invoice_items: { qty: number; unit_price: number }[]; payments: { amount: number }[]; refunds: { amount: number }[] }
const paise = (n: number) => Math.round(n * 100)
const inr = (p: number) => `₹${(p / 100).toFixed(2)}`

export default function MyRecordsPage() {
  const [labs, setLabs] = useState<Lab[]>([])
  const [invs, setInvs] = useState<Inv[]>([])
  const [adds, setAdds] = useState<{ id: string; note: string; created_at: string }[]>([])
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    void (async () => {
      const l = await supabase.from('lab_orders').select('id,kind,test_name,result,created_at').eq('status', 'published').order('created_at', { ascending: false })
      const i = await supabase.from('invoices').select('id,status,created_at,invoice_items(qty,unit_price),payments(amount),refunds(amount)').order('created_at', { ascending: false })
      const ad = await supabase.from('consultation_addenda').select('id,note,created_at').order('created_at', { ascending: false })
      setAdds((ad.data ?? []) as { id: string; note: string; created_at: string }[])
      if (l.error || i.error) setErr((l.error ?? i.error)?.message ?? '')
      setLabs((l.data ?? []) as Lab[]); setInvs((i.data ?? []) as unknown as Inv[])
      setLoading(false)
    })()
  }, [])
  return (
    <main className="mx-auto max-w-2xl space-y-6 p-4">
      <h1 className="text-2xl font-semibold">My reports and bills</h1>
      <p role="alert">{err}</p>
      {loading && <p>Loading…</p>}
      <section className="space-y-2">
        <h2 className="text-xl">Reports</h2>
        {!loading && labs.length === 0 && <p>No published reports yet.</p>}
        {labs.map((r) => (
          <div key={r.id} className="rounded-xl border p-3">
            <p className="font-medium">{r.test_name} ({r.kind}), {new Date(r.created_at).toLocaleDateString()}</p>
            <p className="whitespace-pre-wrap">{r.result}</p>
          </div>
        ))}
        <p className="text-sm">Please discuss results with your doctor.</p>
      </section>
      {adds.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-xl">Corrections from your doctor</h2>
          {adds.map((a) => <p key={a.id} className="rounded-xl border p-3">{new Date(a.created_at).toLocaleDateString()}: {a.note}</p>)}
        </section>
      )}
      <section className="space-y-2">
        <h2 className="text-xl">Bills</h2>
        {!loading && invs.length === 0 && <p>No bills yet.</p>}
        {invs.map((v) => {
          const total = v.invoice_items.reduce((s, x) => s + x.qty * paise(x.unit_price), 0)
          const paid = v.payments.reduce((s, x) => s + paise(x.amount), 0) - v.refunds.reduce((s, x) => s + paise(x.amount), 0)
          return <div key={v.id} className="rounded-xl border p-3">{new Date(v.created_at).toLocaleDateString()}: total {inr(total)}, paid {inr(paid)}, balance {inr(total - paid)} ({v.status})</div>
        })}
      </section>
    </main>
  )
}
