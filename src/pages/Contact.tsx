import { useSettings } from '@/lib/useSettings'
export default function Contact() {
  const s = useSettings()
  const rows: [string, string | null | undefined][] = [['Address', s.hospital_address], ['Phone', s.hospital_phone], ['Emergency', s.emergency_phone], ['Email', s.hospital_email], ['Opening hours', s.opening_hours]]
  return (
    <main className="mx-auto w-[min(720px,calc(100%-24px))] py-14">
      <h1 className="text-4xl font-bold">Contact</h1>
      <dl className="glass mt-6 space-y-4 rounded-glass p-6">{rows.map(([k, v]) => <div key={k}><dt className="text-sm text-mute">{k}</dt><dd className="font-semibold">{v || 'Not set yet'}</dd></div>)}</dl>
    </main>
  )
}
