import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '@/lib/supabase'

type Inv = { id: string; status: string; patients: { patient_code: string } | null; invoice_items: { qty: number; unit_price: number }[]; payments: { amount: number }[]; refunds: { amount: number }[]; insurance_records: { insurer: string; policy_no: string; claim_amount: number; status: string }[] }
const paise = (n: number) => Math.round(n * 100)
const inr = (p: number) => `₹${(p / 100).toFixed(2)}`

export default function BillingPage() {
  const [rows, setRows] = useState<Inv[]>([])
  const [msg, setMsg] = useState('')
  const load = async () => {
    const { data, error } = await supabase.from('invoices').select('id,status,patients(patient_code),invoice_items(qty,unit_price),payments(amount),refunds(amount),insurance_records(insurer,policy_no,claim_amount,status)').order('created_at', { ascending: false }).limit(50)
    if (error) setMsg(error.message)
    else setRows(data as unknown as Inv[])
  }
  useEffect(() => { void load() }, [])
  const run = async (fn: string, args: Record<string, unknown>, ok: string) => {
    const { error } = await supabase.rpc(fn, args)
    setMsg(error ? error.message : ok)
    await load()
  }
  const create = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    void run('create_invoice', { p_patient_code: f.get('code'), p_description: f.get('desc'), p_qty: Number(f.get('qty')), p_price: Number(f.get('price')) }, 'Invoice created')
  }
  const pay = (id: string) => (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    void run('record_payment', { p_invoice: id, p_amount: Number(f.get('amount')), p_method: f.get('method') }, 'Payment recorded')
  }
  const c = 'rounded border bg-transparent p-1'
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4">
      <h1 className="text-2xl font-semibold">Billing</h1>
      <form onSubmit={create} className="flex flex-wrap gap-2">
        <input name="code" required placeholder="Patient ID" className={c} />
        <input name="desc" required placeholder="Service" className={c} />
        <input name="qty" type="number" min={1} defaultValue={1} className={`${c} w-16`} aria-label="Quantity" />
        <input name="price" type="number" min={0} step="0.01" required placeholder="₹ price" className={`${c} w-24`} />
        <button className={c}>Create invoice</button>
      </form>
      <p role="status">{msg}</p>
      {rows.length === 0 && <p>No invoices yet.</p>}
      {rows.map((i) => {
        const total = i.invoice_items.reduce((s, x) => s + x.qty * paise(x.unit_price), 0)
        const paid = i.payments.reduce((s, x) => s + paise(x.amount), 0) - i.refunds.reduce((s, x) => s + paise(x.amount), 0)
        return (
          <section key={i.id} className="space-y-2 rounded-xl border p-3">
            <p>{i.patients?.patient_code}: total {inr(total)}, paid {inr(paid)}, balance {inr(total - paid)} ({i.status})</p>
            {i.status === 'open' && (
              <form onSubmit={pay(i.id)} className="flex gap-2">
                <input name="amount" type="number" min={0.01} step="0.01" required placeholder="Amount received" className={c} />
                <select name="method" className={c}><option value="cash">Cash</option><option value="card">Card</option><option value="upi">UPI</option><option value="insurance">Insurance</option></select>
                <button className={c}>Record payment</button>
              </form>
            )}
            {i.insurance_records.map((r, k) => <p key={k} className="text-sm">Insurance: {r.insurer} {r.policy_no}, claim {inr(paise(r.claim_amount))} ({r.status})</p>)}
            {paid > 0 && (
              <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); if (window.confirm('Record this refund?')) void run('refund_payment', { p_invoice: i.id, p_amount: Number(f.get('amount')), p_reason: f.get('reason') }, 'Refund recorded') }} className="flex gap-2">
                <input name="amount" type="number" min={0.01} step="0.01" required placeholder="Refund amount" className={c} />
                <input name="reason" required placeholder="Reason" className={c} /><button className={c}>Refund</button>
              </form>
            )}
            <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); void run('add_insurance', { p_invoice: i.id, p_insurer: f.get('insurer'), p_policy: f.get('policy'), p_claim: Number(f.get('claim')) }, 'Insurance recorded') }} className="flex flex-wrap gap-2">
              <input name="insurer" required placeholder="Insurer" className={c} /><input name="policy" required placeholder="Policy no." className={c} />
              <input name="claim" type="number" min={0} step="0.01" required placeholder="Claim amount" className={`${c} w-28`} /><button className={c}>Add insurance</button>
            </form>
          </section>
        )
      })}
    </main>
  )
}
