import { Link } from 'react-router-dom'
export default function ComingSoon({ title, phase }: { title: string; phase: string }) {
  return (
    <main className="mx-auto w-[min(720px,calc(100%-24px))] py-24 text-center">
      <h1 className="text-4xl font-bold">{title}</h1>
      <p className="mt-4 text-mute">This section is planned for {phase} and is not available yet.</p>
      <Link to="/" className="btn btn-glass mt-8">Back to home</Link>
    </main>
  )
}
