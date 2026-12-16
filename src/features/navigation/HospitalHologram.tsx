import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { spots, directions } from './blocks'
const Scene3D = lazy(() => import('./Scene3D'))
const Map2D = lazy(() => import('./Map2D'))

const webglOk = () => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')) } catch { return false } }
const MAPS = 'https://www.google.com/maps/dir/?api=1&destination=Kaduthuruthy,+Kottayam,+Kerala'
const EMBED = 'https://maps.google.com/maps?q=Kaduthuruthy,+Kottayam,+Kerala&z=14&output=embed'

export default function HospitalHologram() {
  const [open, setOpen] = useState(false)
  const [fromId, setFromId] = useState('entrance')
  const [toId, setToId] = useState<string | null>(null)
  const [go, setGo] = useState(false)
  const [view, setView] = useState<'3d' | '2d' | 'map'>('3d')
  const [gl, setGl] = useState(true)
  const [info, setInfo] = useState('')
  useEffect(() => setGl(webglOk()), [])
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.body.style.overflow = 'hidden'; window.addEventListener('keydown', k)
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', k) }
  }, [open])
  const from = spots.find((s) => s.id === fromId)!
  const to = useMemo(() => (go && toId ? spots.find((s) => s.id === toId) ?? null : null), [go, toId])
  const steps = useMemo(() => (to ? directions(from, to) : []), [from, to])
  const pick = (id: string) => { setToId(id); setGo(false); setInfo(spots.find((s) => s.id === id)?.name ?? '') }
  const locate = () => {
    if (!navigator.geolocation) return setInfo('Location is not available in this browser.')
    navigator.geolocation.getCurrentPosition(
      () => { setFromId('entrance'); setInfo('Phone GPS cannot see inside the building, so your position is set to the Main Entrance. Change it below if you are elsewhere.') },
      () => setInfo('Location permission was denied. Choose your position from the list.'))
  }
  const sel = 'w-full rounded border border-cyan-400/40 bg-slate-900/70 p-2 text-sm text-white'
  const scene = (big: boolean) => (
    <Suspense fallback={<p className="p-6 text-cyan-200" role="status">Loading 3D hospital…</p>}>
      {!gl ? <p className="p-6 text-cyan-100">3D is not supported on this device. Use the 2D plan.</p>
        : <Scene3D from={from} to={to} onPick={pick} big={big} />}
    </Suspense>
  )
  return (
    <>
      <div className="holo relative z-0 h-[26rem] w-full overflow-hidden rounded-glass sm:h-[32rem]">
        {scene(false)}
        <div className="pointer-events-none absolute left-3 top-3 text-xs text-[#003B7A]">Interactive hospital hologram. Tap a block.</div>
        <button className="btn btn-primary absolute bottom-3 right-3" onClick={() => setOpen(true)}>Enlarge and navigate</button>
      </div>
      {open && (
        <div className="fixed inset-0 z-[70] flex flex-col bg-[#001B45] text-white isolate md:flex-row" role="dialog" aria-modal="true" aria-label="Hospital 3D map and directions">
          <div className="relative isolate min-h-[45vh] flex-1 overflow-hidden">
            <div className="absolute left-3 top-3 z-10 flex gap-2">
              {(['3d', '2d', 'map'] as const).map((v) => <button key={v} onClick={() => setView(v)} className={`rounded-full border px-3 py-1 text-sm ${view === v ? 'bg-[#00B8B0] text-slate-900' : 'bg-slate-900/70'}`}>{v === '3d' ? '3D' : v === '2d' ? '2D plan' : 'Street map'}</button>)}
            </div>
            <button onClick={() => setOpen(false)} className="absolute right-3 top-3 z-10 rounded-full border bg-slate-900/80 px-3 py-1 text-sm" aria-label="Close">Close ✕</button>
            {view === '3d' && scene(true)}
            {view === '2d' && <Suspense fallback={null}><Map2D from={from} to={to} onPick={pick} /></Suspense>}
            {view === 'map' && <iframe title="Hospital location map" src={EMBED} className="h-full w-full border-0" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />}
          </div>
          <aside className="w-full space-y-3 overflow-y-auto border-l border-cyan-400/30 bg-[#003B7A] p-4 md:w-80">
            <h2 className="text-xl font-semibold">Find your way</h2>
            <button onClick={locate} className="w-full rounded border border-cyan-400/60 p-2 text-sm">Select my position</button>
            <label className="block text-sm">My position<select value={fromId} onChange={(e) => { setFromId(e.target.value); setGo(false) }} className={sel}>{spots.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
            <label className="block text-sm">Destination<select value={toId ?? ''} onChange={(e) => { if (e.target.value) pick(e.target.value) }} className={sel}><option value="">Choose a block</option>{spots.filter((s) => s.id !== fromId).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
            <button disabled={!toId || toId === fromId} onClick={() => setGo(true)} className="w-full rounded bg-[#00B8B0] p-2 font-medium text-slate-900 disabled:opacity-40">Go</button>
            <p className="text-sm text-cyan-200" role="status">{info}</p>
            {steps.length > 0 && <ol className="list-decimal space-y-1 pl-5 text-sm">{steps.map((s, i) => <li key={i}>{s}</li>)}</ol>}
            <a href={MAPS} target="_blank" rel="noopener noreferrer" className="block rounded border border-cyan-400/60 p-2 text-center text-sm">Directions to the hospital in Google Maps</a>
          </aside>
        </div>
      )}
    </>
  )
}
