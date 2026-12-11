import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

interface Row { key: string; value: string | null; description: string | null }

export default function AdminSettings() {
  const [rows, setRows] = useState<Row[]>([]); const [loading, setLoading] = useState(true)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  useEffect(() => { supabase.from('system_settings').select('key,value,description').order('key').then(({ data, error }) => {
    if (error) setMsg({ ok: false, text: 'Settings could not be loaded.' }); setRows((data as Row[]) ?? []); setLoading(false) }) }, [])

  async function save(r: Row) {
    const { error } = await supabase.from('system_settings').update({ value: r.value?.trim() || null }).eq('key', r.key)
    setMsg(error ? { ok: false, text: `${r.key} could not be saved.` } : { ok: true, text: `${r.description ?? r.key} saved` })
  }
  return (
    <section className="glass rounded-glass p-6" aria-labelledby="sh">
      <h1 id="sh" className="text-3xl font-bold">Hospital settings</h1>
      <p className="mt-1 text-mute">These appear on the public website. Leave a value empty to show it as not set.</p>
      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`mt-4 ${msg.ok ? 'text-ok' : 'text-crit'}`}>{msg.text}</p>}
      {loading ? <p role="status" className="mt-6 text-mute">Loading…</p> : (
        <ul className="mt-6 space-y-4">{rows.map((r, i) => (
          <li key={r.key} className="grid items-end gap-2 sm:grid-cols-[1fr_auto]">
            <div><label htmlFor={r.key} className="mb-1 block text-sm font-medium">{r.description ?? r.key}</label>
              {r.key === 'demo_mode'
                ? <select id={r.key} className="field" value={r.value ?? 'false'} onChange={(e) => setRows(rows.map((x, j) => j === i ? { ...x, value: e.target.value } : x))}><option value="true">On</option><option value="false">Off</option></select>
                : <input id={r.key} className="field" value={r.value ?? ''} onChange={(e) => setRows(rows.map((x, j) => j === i ? { ...x, value: e.target.value } : x))} />}
            </div>
            <button className="btn btn-primary" onClick={() => save(r)}>Save</button>
          </li>))}</ul>)}
    </section>
  )
}
