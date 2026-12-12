import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from '@/lib/supabase'

type Bed = { id: string; label: string; wards: { name: string; category: string } | null }
type Adm = { id: string; bed_id: string; patients: { patient_code: string } | null }

export default function AdmissionsPage() {
  const [beds, setBeds] = useState<Bed[]>([])
  const [adms, setAdms] = useState<Adm[]>([])
  const [msg, setMsg] = useState('')
  const load = async () => {
    const b = await supabase.from('beds').select('id,label,wards!inner(name,category,is_active)').eq('wards.is_active', true).order('label')
    const a = await supabase.from('admissions').select('id,bed_id,patients(patient_code)').is('discharged_at', null)
    if (b.error || a.error) setMsg((b.error ?? a.error)?.message ?? '')
    else { setBeds(b.data as unknown as Bed[]); setAdms(a.data as unknown as Adm[]) }
  }
  useEffect(() => { void load() }, [])
  const step = async (args: Record<string, unknown>) => {
    const { error } = await supabase.rpc('admission_step', args)
    setMsg(error ? error.message : 'Saved')
    await load()
  }
  const taken = new Set(adms.map((a) => a.bed_id))
  const free = beds.filter((b) => !taken.has(b.id))
  const name = (b: Bed) => `${b.wards?.name ?? ''} ${b.label} (${b.wards?.category ?? ''})`
  const admit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    void step({ p_action: 'admit', p_patient_code: f.get('code'), p_bed: f.get('bed') })
  }
  const move = (id: string) => (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    void step({ p_action: 'transfer', p_admission: id, p_bed: new FormData(e.currentTarget).get('bed') })
  }
  const out = (id: string) => (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (window.confirm('Discharge this patient? This cannot be undone.')) void step({ p_action: 'discharge', p_admission: id, p_summary: new FormData(e.currentTarget).get('summary') })
  }
  const c = 'rounded border bg-transparent p-1'
  const options = free.map((b) => <option key={b.id} value={b.id}>{name(b)}</option>)
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4">
      <h1 className="text-2xl font-semibold">Admissions and beds</h1>
      <p>{free.length} of {beds.length} beds available</p>
      <form onSubmit={admit} className="flex flex-wrap gap-2">
        <input name="code" required placeholder="Patient ID" className={c} />
        <select name="bed" required className={c}>{options}</select>
        <button className={c}>Admit</button>
      </form>
      <p role="status">{msg}</p>
      {adms.length === 0 && <p>No current inpatients.</p>}
      {adms.map((a) => (
        <section key={a.id} className="space-y-2 rounded-xl border p-3">
          <p>{a.patients?.patient_code} in {name(beds.find((b) => b.id === a.bed_id) ?? { id: '', label: '?', wards: null })}</p>
          <form onSubmit={move(a.id)} className="flex gap-2"><select name="bed" required className={c}>{options}</select><button className={c}>Transfer</button></form>
          <form onSubmit={out(a.id)} className="flex gap-2"><input name="summary" required placeholder="Discharge summary" className={`${c} flex-1`} /><button className={c}>Discharge</button></form>
        </section>
      ))}
    </main>
  )
}
