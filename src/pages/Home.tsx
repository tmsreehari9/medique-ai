import { Link } from 'react-router-dom'
import { CalendarCheck, Siren, Activity } from 'lucide-react'
import HospitalHologram from '@/features/navigation/HospitalHologram'
import { useSettings } from '@/lib/useSettings'
import DepartmentGrid from '@/features/departments/DepartmentGrid'

const steps = [
  ['Create your account', 'Register with your email and confirm it with a 6-digit code.'],
  ['Choose a doctor', 'Pick a department, a doctor and an open time.'],
  ['Get your token', 'Check in at the hospital and follow your place in the queue live.'],
]

export default function Home() {
  const s = useSettings()
  return (
    <main>
      <section className="mx-auto grid w-[min(1120px,calc(100%-24px))] items-center gap-10 py-16 md:grid-cols-2 md:py-24">
        <div>
          <h1 className="text-5xl font-bold leading-[1.05] md:text-6xl">{s.hospital_tagline ?? 'Advanced Healthcare. Smarter Patient Care.'}</h1>
          <p className="mt-5 max-w-md text-lg text-mute">Book a doctor at Lifecare Multispeciality Hospital in Kaduthuruthy, and see how long the wait is before you leave home.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/book" className="btn btn-primary"><CalendarCheck size={18} aria-hidden /> Book an appointment</Link>
            <Link to="/queue" className="btn btn-glass"><Activity size={18} aria-hidden /> Live queue</Link>
          </div>
        </div>
        <HospitalHologram />
      </section>

      <section className="mx-auto w-[min(1120px,calc(100%-24px))]" aria-labelledby="em">
        <div className="glass flex flex-wrap items-center justify-between gap-4 rounded-glass p-6">
          <div className="flex items-center gap-3"><Siren className="text-crit" aria-hidden />
            <div><h2 id="em" className="text-xl font-bold">Emergency</h2>
              <p className="text-mute">If someone is in danger, go to the nearest emergency department or call your local emergency number now. Do not use this website.</p></div>
          </div>
          <p className="font-display text-2xl font-bold">{s.emergency_phone ?? 'Number set by administrator'}</p>
        </div>
      </section>

      <section className="mx-auto mt-20 w-[min(1120px,calc(100%-24px))]">
        <h2 className="text-3xl font-bold">Departments</h2>
        <DepartmentGrid limit={8} />
        <Link to="/departments" className="btn btn-glass mt-6">See all departments</Link>
      </section>

      <section className="mx-auto mt-20 w-[min(1120px,calc(100%-24px))]">
        <h2 className="text-3xl font-bold">How an appointment works</h2>
        <ol className="mt-6 grid gap-4 md:grid-cols-3">
          {steps.map(([t, d], i) => (
            <li key={t} className="glass rounded-glass p-6"><span className="font-display text-3xl font-bold text-teal">{i + 1}</span>
              <h3 className="mt-2 text-xl font-bold">{t}</h3><p className="mt-1 text-mute">{d}</p></li>
          ))}
        </ol>
      </section>
    </main>
  )
}
