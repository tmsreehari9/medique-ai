import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'

type N = { id: string; title: string; body: string; read: boolean; created_at: string }

export default function NotificationsPage() {
  const [rows, setRows] = useState<N[]>([])
  const [err, setErr] = useState('')
  const load = async () => {
    const { data, error } = await supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(50)
    if (error) setErr(error.message)
    else setRows(data as N[])
  }
  useEffect(() => { void load() }, [])
  return (
    <main className="mx-auto max-w-2xl space-y-3 p-4">
      <h1 className="text-2xl font-semibold">Notifications</h1>
      <p role="alert">{err}</p>
      <button className="rounded border p-1" onClick={async () => { await supabase.rpc('mark_notifications_read'); await load() }}>Mark all read</button>
      {rows.length === 0 && <p>No notifications yet.</p>}
      {rows.map((n) => (
        <section key={n.id} className="rounded-xl border p-3">
          <p className={n.read ? '' : 'font-semibold'}>{n.title}</p>
          <p>{n.body}</p>
          <p className="text-xs">{new Date(n.created_at).toLocaleString()}</p>
        </section>
      ))}
    </main>
  )
}
