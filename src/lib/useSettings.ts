import { useEffect, useState } from 'react'
import { supabase, isSupabaseConfigured } from './supabase'

export type Settings = Record<string, string | null>
export function useSettings() {
  const [settings, setSettings] = useState<Settings>({})
  useEffect(() => {
    if (!isSupabaseConfigured) return
    supabase.from('system_settings').select('key,value').then(({ data }) => {
      if (data) setSettings(Object.fromEntries(data.map((r) => [r.key, r.value])))
    })
  }, [])
  return settings
}
