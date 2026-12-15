import { useState } from 'react'
import { supabase } from '@/lib/supabase'

export default function GoogleButton() {
  const [err, setErr] = useState('')
  const go = async () => {
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/portal` } })
    if (error) setErr(error.message)
  }
  return (
    <div className="my-3">
      <button type="button" onClick={() => void go()} className="w-full rounded-xl border p-2">Continue with Google</button>
      <p role="alert" className="text-sm">{err}</p>
    </div>
  )
}
