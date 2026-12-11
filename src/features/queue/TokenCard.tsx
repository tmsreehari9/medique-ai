import { useCallback, useEffect, useState } from 'react'
import { Ticket } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { formatWait } from '@/lib/wait'

interface T { token_number: number; status: string; doctor_name: string; department: string; queue_position: number; now_serving: number | null; est_wait_minutes: number }
const say: Record<string, string> = { waiting: 'Waiting', called: 'Please go to the consultation room', in_consultation: 'In consultation' }

export default function TokenCard() {
  const [t, setT] = useState<T | null>(null)
  const load = useCallback(async () => { const { data } = await supabase.rpc('my_active_token'); setT(((data as T[]) ?? [])[0] ?? null) }, [])
  useEffect(() => {
    load(); const id = setInterval(() => { if (!document.hidden) load() }, 10000)
    const ch = supabase.channel('my-token').on('postgres_changes', { event: '*', schema: 'public', table: 'queue_tokens' }, load).subscribe()
    return () => { clearInterval(id); supabase.removeChannel(ch) }
  }, [load])
  if (!t) return null
  return (
    <section className="glass mt-6 rounded-glass p-6" aria-labelledby="tk" aria-live="polite">
      <h2 id="tk" className="flex items-center gap-2 text-xl font-bold"><Ticket aria-hidden /> Your token today</h2>
      <div className="mt-3 flex flex-wrap items-end gap-8">
        <p className="font-display text-6xl font-bold text-brand">#{t.token_number}</p>
        <div className="text-sm"><p className="font-semibold">{say[t.status] ?? t.status}</p><p className="text-mute">{t.doctor_name}, {t.department}</p></div>
        {t.status === 'waiting' && <div className="text-sm"><p>Place in line: <b>{t.queue_position}</b></p><p className="text-mute">Now serving: {t.now_serving ?? 'none yet'}</p><p className="text-mute">{formatWait(t.est_wait_minutes)} (estimate)</p></div>}
      </div>
    </section>
  )
}
