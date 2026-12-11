import { lazy, Suspense, useEffect, useState } from 'react'
const HospitalScene = lazy(() => import('./HospitalScene'))

function webglOk() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')) } catch { return false }
}

// Static SVG fallback: also shown while the 3D chunk loads, on reduced-motion-and-no-WebGL, and on very small data budgets.
function Fallback() {
  return (
    <svg viewBox="0 0 400 300" role="img" aria-label="Illustration of the hospital building" className="h-full w-full">
      <rect x="110" y="90" width="180" height="150" rx="14" fill="rgb(var(--sky) / .55)" stroke="rgb(var(--brand))" strokeWidth="2" />
      <rect x="40" y="150" width="80" height="90" rx="10" fill="rgb(var(--sky) / .4)" stroke="rgb(var(--brand))" strokeWidth="2" />
      <rect x="280" y="150" width="80" height="90" rx="10" fill="rgb(var(--sky) / .4)" stroke="rgb(var(--brand))" strokeWidth="2" />
      <rect x="185" y="40" width="30" height="8" rx="2" fill="rgb(var(--teal))" /><rect x="196" y="29" width="8" height="30" rx="2" fill="rgb(var(--teal))" />
      <rect x="30" y="240" width="340" height="8" rx="4" fill="rgb(var(--brand) / .5)" />
    </svg>
  )
}

export default function HeroVisual() {
  const [mode, setMode] = useState<'static' | '3d'>('static')
  const [still, setStill] = useState(false)
  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    const saveData = (navigator as unknown as { connection?: { saveData?: boolean } }).connection?.saveData
    setStill(reduce)
    if (webglOk() && !saveData) setMode('3d')
  }, [])
  return (
    <div className="glass aspect-[4/3] w-full overflow-hidden rounded-glass">
      {mode === '3d' ? <Suspense fallback={<Fallback />}><HospitalScene still={still} /></Suspense> : <Fallback />}
    </div>
  )
}
