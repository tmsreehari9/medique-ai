import { Link } from 'react-router-dom'
import { useSettings } from '@/lib/useSettings'

export default function Footer() {
  const s = useSettings()
  return (
    <footer className="mx-auto mt-24 w-[min(1120px,calc(100%-24px))] pb-10 text-sm text-mute">
      <div className="glass grid gap-6 rounded-glass p-6 md:grid-cols-3">
        <div>
          <p className="font-display text-lg font-bold text-ink">{s.hospital_name ?? 'Lifecare Multispeciality Hospital'}</p>
          <p>{s.hospital_address ?? 'Kaduthuruthy, Kottayam, Kerala, India'}</p>
        </div>
        <ul className="space-y-1">
          <li><Link to="/departments">Departments</Link></li>
          <li><Link to="/book">Book an appointment</Link></li>
          <li><Link to="/faq">Frequently asked questions</Link></li>
        </ul>
        <ul className="space-y-1">
          <li><Link to="/privacy">Privacy policy</Link></li>
          <li><Link to="/terms">Terms and conditions</Link></li>
          <li><Link to="/careers">Careers</Link></li>
        </ul>
      </div>
      <p className="mt-4 text-center">This is a demonstration system. It is not a substitute for emergency services or clinical judgement.</p>
    </footer>
  )
}
