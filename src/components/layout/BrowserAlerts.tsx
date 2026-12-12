import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/features/authentication/AuthProvider'

const supported = typeof window !== 'undefined' && 'Notification' in window

export default function BrowserAlerts() {
  const { session } = useAuth()
  const [perm, setPerm] = useState<NotificationPermission>(supported ? Notification.permission : 'denied')
  const uid = session?.user.id

  useEffect(() => {
    if (!uid || perm !== 'granted') return
    const channel = supabase.channel(`alerts-${uid}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${uid}` }, (payload) => {
        const n = payload.new as { title: string; body: string }
        try { new Notification(n.title, { body: n.body, tag: 'lifecare' }) } catch { /* some mobile browsers block this */ }
      })
      .subscribe()
    return () => { void supabase.removeChannel(channel) }
  }, [uid, perm])

  if (!uid || !supported || perm !== 'default') return null
  return (
    <div className="fixed bottom-3 right-3 z-50 flex items-center gap-2 rounded-xl border bg-white p-2 text-sm shadow dark:bg-slate-800">
      <span>Get alerts for appointments and reports?</span>
      <button className="rounded border px-2 py-1" onClick={() => void Notification.requestPermission().then(setPerm)}>Turn on</button>
      <button className="px-1" aria-label="Dismiss" onClick={() => setPerm('denied')}>×</button>
    </div>
  )
}
