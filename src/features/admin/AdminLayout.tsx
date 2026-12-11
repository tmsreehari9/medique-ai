import { NavLink, Outlet } from 'react-router-dom'
import { Building2, Settings, Stethoscope } from 'lucide-react'

const items = [
  { to: '/admin/departments', label: 'Departments', icon: Building2 },
  { to: '/admin/doctors', label: 'Doctors and schedules', icon: Stethoscope },
  { to: '/admin/settings', label: 'Hospital settings', icon: Settings },
]
export default function AdminLayout() {
  return (
    <div className="mx-auto grid w-[min(1120px,calc(100%-24px))] gap-6 py-10 md:grid-cols-[220px_1fr]">
      <nav aria-label="Admin" className="glass h-fit rounded-glass p-3">
        <ul className="flex gap-1 overflow-x-auto md:flex-col">
          {items.map(({ to, label, icon: I }) => (
            <li key={to}><NavLink to={to} className={({ isActive }) => `flex items-center gap-2 whitespace-nowrap rounded-pane px-3 py-3 ${isActive ? 'bg-brand/10 font-semibold text-brand' : 'text-mute hover:text-ink'}`}><I size={18} aria-hidden />{label}</NavLink></li>
          ))}
        </ul>
      </nav>
      <div><Outlet /></div>
    </div>
  )
}
