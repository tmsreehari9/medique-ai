import { Link, useParams } from 'react-router-dom'

const pages: Record<string, { title: string; body: string[] }> = {
  faq: { title: 'Frequently asked questions', body: [
    'How do I book an appointment? Register, verify your email, then choose a department, doctor and time on the booking page.',
    'How do I sign in with a code? Enter your email, then type the 6-digit code we send you. Codes expire quickly and can be requested again after a short wait.',
    'Can I cancel or reschedule? Yes, from your patient portal before your appointment.',
    'Is my medical information private? Records are visible only to you and authorised staff, and access is logged.' ] },
  privacy: { title: 'Privacy policy', body: [
    'DEMONSTRATION TEXT: this policy must be reviewed by a qualified legal adviser before real use.',
    'We collect the details you give at registration and the records created during your care, to provide that care and run the hospital.',
    'Clinical records are visible only to you and authorised clinical staff. Access to records is logged.',
    'To ask for a correction or deletion, contact the hospital office using the details on the Contact page.' ] },
  terms: { title: 'Terms and conditions', body: [
    'DEMONSTRATION TEXT: these terms must be reviewed by a qualified legal adviser before real use.',
    'This website helps you book appointments and view your records. It does not give medical advice.',
    'Queue and waiting-time figures are estimates only and may change.',
    'In an emergency do not use this website. Call the emergency number.' ] },
  emergency: { title: 'Emergency services', body: [
    'In a medical emergency call 112 (India national emergency number) or 108 (ambulance) immediately.',
    'This website does not assess emergencies and online booking is not for urgent care.',
    'Hospital emergency contact details are set by the administrator on the Contact page.' ] },
  careers: { title: 'Careers', body: ['No vacancies are published at the moment. Check back later or contact the hospital office.'] },
  news: { title: 'News and announcements', body: ['No announcements have been published yet.'] },
  health: { title: 'Health information', body: [
    'General health articles will be published here once reviewed by hospital doctors.',
    'Nothing on this website replaces advice from your own doctor.' ] },
}

export default function InfoPage() {
  const { slug = '' } = useParams()
  const p = pages[slug]
  return (
    <main className="mx-auto max-w-2xl space-y-3 p-4">
      <h1 className="text-2xl font-semibold">{p ? p.title : 'Page not found'}</h1>
      {p ? p.body.map((t) => <p key={t}>{t}</p>) : <p>This page does not exist.</p>}
      <nav className="flex flex-wrap gap-3 pt-4 text-sm" aria-label="Information pages">
        <Link to="/">Home</Link>
        {Object.entries(pages).map(([k, v]) => <Link key={k} to={`/info/${k}`}>{v.title}</Link>)}
      </nav>
    </main>
  )
}
