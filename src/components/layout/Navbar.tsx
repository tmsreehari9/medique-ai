import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Menu, Moon, Sun, X } from 'lucide-react'
import { useTheme } from './ThemeProvider'
import { useAuth } from '@/features/authentication/AuthProvider'
import { homeFor } from '@/lib/roles'

const links = [
  { to: '/departments', label: 'Departments' },
  { to: '/doctors', label: 'Doctors' },
  { to: '/emergency', label: 'Emergency' },
  { to: '/contact', label: 'Contact' },
]

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const { theme, toggle } = useTheme()
  const { session, roles, signOut } = useAuth()
  return (
    <header className="sticky top-3 z-40 mx-auto mt-3 w-[min(1120px,calc(100%-24px))]">
      <nav aria-label="Main" className="glass flex items-center justify-between rounded-full px-4 py-2">
        <Link to="/" className="flex items-center gap-2 font-display text-lg font-bold">
          <img src="/brand/logo.png" alt="Life Care Hospital" className="h-10 w-auto" />
        </Link>
        <ul className="hidden items-center gap-6 md:flex">
          {links.map((l) => (
            <li key={l.to}><NavLink to={l.to} className={({ isActive }) => (isActive ? 'font-semibold text-brand' : 'text-mute hover:text-ink')}>{l.label}</NavLink></li>
          ))}
        </ul>
        <div className="flex items-center gap-2">
          <button className="btn btn-glass !min-h-[40px] !px-3" onClick={toggle} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}>
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </button>
          {session
            ? <><Link className="btn btn-primary hidden sm:inline-flex" to={homeFor(roles)}>My dashboard</Link>
                <button className="btn btn-glass hidden sm:inline-flex" onClick={signOut}>Sign out</button></>
            : <Link className="btn btn-primary hidden sm:inline-flex" to="/login">Sign in</Link>}
          <button className="btn btn-glass !min-h-[40px] !px-3 md:hidden" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Menu">
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </nav>
      {open && (
        <div className="glass mt-2 rounded-glass p-4 md:hidden">
          <ul className="space-y-1">
            {links.map((l) => <li key={l.to}><Link onClick={() => setOpen(false)} className="block rounded-pane px-3 py-3" to={l.to}>{l.label}</Link></li>)}
            <li><Link onClick={() => setOpen(false)} className="block rounded-pane px-3 py-3 font-semibold" to={session ? homeFor(roles) : '/login'}>{session ? 'My dashboard' : 'Sign in'}</Link></li>
          </ul>
        </div>
      )}
    </header>
  )
}
