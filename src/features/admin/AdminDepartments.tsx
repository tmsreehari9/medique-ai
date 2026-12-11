import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase } from '@/lib/supabase'
import { slugify } from '@/lib/slug'
import { Field } from '@/components/ui/Field'

interface Dept { id: string; name: string; slug: string; description: string | null; consultation_fee: number; consultation_hours: string | null; is_active: boolean }
const blank = { name: '', description: '', consultation_fee: '0', consultation_hours: '' }
const PAGE = 10

export default function AdminDepartments() {
  const [rows, setRows] = useState<Dept[]>([])
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState(''); const [page, setPage] = useState(0)
  const [editId, setEditId] = useState<string | 'new' | null>(null)
  const [f, setF] = useState(blank)
  const [err, setErr] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const { data, error } = await supabase.from('departments').select('*').order('name')
    if (error) setErr('Departments could not be loaded.'); setRows((data as Dept[]) ?? []); setLoading(false)
  }, [])
  useEffect(() => { load() }, [load])

  const filtered = rows.filter((d) => d.name.toLowerCase().includes(q.toLowerCase()))
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE))
  const shown = filtered.slice(page * PAGE, page * PAGE + PAGE)

  function edit(d: Dept | null) {
    setOk(null); setErr(null)
    setEditId(d ? d.id : 'new')
    setF(d ? { name: d.name, description: d.description ?? '', consultation_fee: String(d.consultation_fee), consultation_hours: d.consultation_hours ?? '' } : blank)
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    const fee = Number(f.consultation_fee)
    if (f.name.trim().length < 2) return setErr('Enter a department name.')
    if (!Number.isFinite(fee) || fee < 0) return setErr('Enter a fee of 0 or more.')
    setBusy(true); setErr(null)
    const body = { name: f.name.trim(), slug: slugify(f.name), description: f.description.trim() || null, consultation_fee: fee, consultation_hours: f.consultation_hours.trim() || null }
    const { error } = editId === 'new' ? await supabase.from('departments').insert(body) : await supabase.from('departments').update(body).eq('id', editId!)
    setBusy(false)
    if (error) return setErr(error.code === '23505' ? 'A department with that name already exists.' : 'The department could not be saved.')
    setOk(editId === 'new' ? 'Department added' : 'Department saved'); setEditId(null); load()
  }

  async function toggle(d: Dept) {
    const { error } = await supabase.from('departments').update({ is_active: !d.is_active }).eq('id', d.id)
    if (error) return setErr('Status could not be changed.')
    setOk(d.is_active ? `${d.name} deactivated` : `${d.name} activated`); load()
  }

  return (
    <section className="glass rounded-glass p-6" aria-labelledby="dh">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 id="dh" className="text-3xl font-bold">Departments</h1>
        <button className="btn btn-primary" onClick={() => edit(null)}>Add department</button>
      </div>
      {err && <p role="alert" className="mt-4 text-crit">{err}</p>}
      {ok && <p role="status" className="mt-4 text-ok">{ok}</p>}

      {editId && (
        <form onSubmit={save} className="mt-6 grid gap-4 rounded-pane border border-mute/20 p-4 sm:grid-cols-2" noValidate>
          <Field label="Name" name="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <Field label="Consultation fee (₹)" name="fee" type="number" min="0" step="1" value={f.consultation_fee} onChange={(e) => setF({ ...f, consultation_fee: e.target.value })} />
          <div className="sm:col-span-2"><Field label="Description" name="desc" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></div>
          <div className="sm:col-span-2"><Field label="Consultation hours" name="hours" placeholder="Mon to Fri, 9 am to 1 pm" value={f.consultation_hours} onChange={(e) => setF({ ...f, consultation_hours: e.target.value })} /></div>
          <div className="flex gap-2 sm:col-span-2"><button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save department'}</button><button type="button" className="btn btn-glass" onClick={() => setEditId(null)}>Cancel</button></div>
        </form>
      )}

      <input className="field mt-6 max-w-sm" placeholder="Search departments" aria-label="Search departments" value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} />
      {loading ? <p role="status" className="mt-6 text-mute">Loading…</p> : shown.length === 0 ? <p className="mt-6 text-mute">No departments match. Add one, or run supabase/seed.sql for the starter list.</p> : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="text-mute"><tr><th className="py-2">Name</th><th>Fee</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>{shown.map((d) => (
              <tr key={d.id} className="border-t border-mute/20">
                <td className="py-3 font-semibold">{d.name}</td><td>₹{Number(d.consultation_fee).toFixed(0)}</td>
                <td><span className={d.is_active ? 'text-ok' : 'text-mute'}>{d.is_active ? 'Active' : 'Inactive'}</span></td>
                <td className="space-x-2 text-right"><button className="btn btn-glass !min-h-[40px]" onClick={() => edit(d)}>Edit</button><button className="btn btn-glass !min-h-[40px]" onClick={() => toggle(d)}>{d.is_active ? 'Deactivate' : 'Activate'}</button></td>
              </tr>))}</tbody>
          </table>
        </div>
      )}
      {pages > 1 && <div className="mt-4 flex items-center justify-between text-sm"><button className="btn btn-glass !min-h-[40px]" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page + 1} of {pages}</span><button className="btn btn-glass !min-h-[40px]" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>Next</button></div>}
    </section>
  )
}
