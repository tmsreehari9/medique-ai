import { useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, Html, Line } from '@react-three/drei'
import type { Group, Mesh } from 'three'
import { blocks, type Block, type Spot, route } from './blocks'

const NAVY = '#003B7A', BLUE = '#0055C8', TEAL = '#00B8B0', WALL = '#FFFFFF'
const OP = 0.92 // solid colours with a slight transparency

function Windows({ b }: { b: Block }) {
  const floors = Math.max(1, Math.round(b.h / 0.55))
  const out = []
  for (let f = 0; f < floors; f++) for (const s of [-1, 1]) {
    out.push(<mesh key={`z${f}${s}`} position={[0, -b.h / 2 + 0.3 + f * (b.h / floors), s * (b.d / 2 + 0.01)]}><boxGeometry args={[b.w * 0.82, 0.18, 0.02]} /><meshStandardMaterial color={BLUE} transparent opacity={0.95} /></mesh>)
    out.push(<mesh key={`x${f}${s}`} position={[s * (b.w / 2 + 0.01), -b.h / 2 + 0.3 + f * (b.h / floors), 0]}><boxGeometry args={[0.02, 0.18, b.d * 0.7]} /><meshStandardMaterial color={BLUE} transparent opacity={0.95} /></mesh>)
  }
  return <>{out}</>
}

function Building({ b, dest, onPick, big }: { b: Block; dest: boolean; onPick: (id: string) => void; big: boolean }) {
  const doorZ = b.z < 0 ? b.d / 2 : -b.d / 2
  return (
    <group position={[b.x, b.h / 2, b.z]} onClick={(e) => { e.stopPropagation(); onPick(b.id) }}>
      <mesh><boxGeometry args={[b.w, b.h, b.d]} /><meshStandardMaterial color={dest ? TEAL : WALL} transparent opacity={OP} /></mesh>
      <Windows b={b} />
      <mesh position={[0, b.h / 2 + 0.06, 0]}><boxGeometry args={[b.w + 0.12, 0.12, b.d + 0.12]} /><meshStandardMaterial color={dest ? '#008F89' : BLUE} /></mesh>
      <mesh position={[0, -b.h / 2 + 0.28, doorZ + (b.z < 0 ? 0.25 : -0.25)]}><boxGeometry args={[0.9, 0.55, 0.5]} /><meshStandardMaterial color={NAVY} transparent opacity={0.9} /></mesh>
      <Html position={[0, b.h / 2 + 0.55, 0]} center zIndexRange={[5, 0]} distanceFactor={big ? 14 : 18} style={{ pointerEvents: 'none' }}>
        <span className="whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-semibold text-white" style={{ background: dest ? '#008F89' : NAVY }}>{b.name}</span>
      </Html>
    </group>
  )
}

function Extras() {
  return (
    <>
      {/* medical cross on the OPD roof */}
      <group position={[-6, 1.95, -3.2]}><mesh><boxGeometry args={[0.9, 0.28, 0.28]} /><meshStandardMaterial color="#e11d48" /></mesh><mesh><boxGeometry args={[0.28, 0.9, 0.28]} /><meshStandardMaterial color="#e11d48" /></mesh></group>
      {/* helipad on the Administration roof */}
      <mesh position={[6, 2.0, 3.2]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.55, 0.75, 32]} /><meshStandardMaterial color={TEAL} /></mesh>
      {/* emergency ambulance bay canopy */}
      <mesh position={[-6, 0.9, 5.3]}><boxGeometry args={[3, 0.1, 1.2]} /><meshStandardMaterial color="#e11d48" transparent opacity={OP} /></mesh>
      {[-7.3, -4.7].map((x) => <mesh key={x} position={[x, 0.45, 5.7]}><boxGeometry args={[0.1, 0.9, 0.1]} /><meshStandardMaterial color={NAVY} /></mesh>)}
      {/* main entrance glass lobby */}
      <mesh position={[-9.5, 0.45, 0]}><boxGeometry args={[1.6, 0.9, 2]} /><meshStandardMaterial color={TEAL} transparent opacity={0.8} /></mesh>
      <mesh position={[-9.5, 0.95, 0]}><boxGeometry args={[2, 0.1, 2.4]} /><meshStandardMaterial color={BLUE} /></mesh>
      {/* central covered corridor */}
      <mesh position={[0, 0.04, 0]}><boxGeometry args={[19, 0.08, 1.2]} /><meshStandardMaterial color="#cfe3f7" /></mesh>
      {/* trees */}
      {[[-10, -5], [-10, 5], [10, -5], [10, 5], [0, 6.2], [0, -6.2]].map(([x, z]) => (
        <group key={`${x}${z}`} position={[x, 0, z]}><mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.05, 0.07, 0.4, 8]} /><meshStandardMaterial color="#7c5a3a" /></mesh><mesh position={[0, 0.65, 0]}><coneGeometry args={[0.35, 0.8, 10]} /><meshStandardMaterial color="#2f9e6b" /></mesh></group>
      ))}
    </>
  )
}

function Arrow({ pts }: { pts: [number, number][] }) {
  const g = useRef<Group>(null)
  const t = useRef(0)
  useFrame((_, d) => {
    if (!g.current || pts.length < 2) return
    const seg = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]))
    const total = seg.reduce((a, c) => a + c, 0)
    t.current = (t.current + d * 2.2) % total
    let r = t.current, i = 0
    while (i < seg.length - 1 && r > seg[i]) { r -= seg[i]; i++ }
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], f = seg[i] ? r / seg[i] : 0
    g.current.position.set(x0 + (x1 - x0) * f, 0.6 + Math.sin(performance.now() / 200) * 0.06, z0 + (z1 - z0) * f)
    g.current.rotation.y = Math.atan2(x1 - x0, z1 - z0)
  })
  return <group ref={g}><mesh rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.3, 0.85, 16]} /><meshStandardMaterial color="#00D9F5" emissive="#00D9F5" emissiveIntensity={0.9} /></mesh></group>
}

function Ping({ x, z }: { x: number; z: number }) {
  const r = useRef<Mesh>(null)
  useFrame(() => { if (r.current) { const s = 1 + ((performance.now() / 900) % 1) * 1.6; r.current.scale.set(s, s, 1) } })
  return (
    <group position={[x, 0.08, z]}>
      <mesh ref={r} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.35, 0.45, 32]} /><meshBasicMaterial color="#e11d48" transparent opacity={0.8} /></mesh>
      <mesh position={[0, 0.7, 0]}><sphereGeometry args={[0.24, 16, 16]} /><meshStandardMaterial color="#e11d48" /></mesh>
      <Html position={[0, 1.3, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}><span className="whitespace-nowrap rounded-md bg-rose-600 px-2 py-0.5 text-xs font-semibold text-white">You are here</span></Html>
    </group>
  )
}

export default function Scene3D({ from, to, onPick, big }: { from: Spot; to: Spot | null; onPick: (id: string) => void; big: boolean }) {
  const pts = to ? route(from, to) : []
  return (
    <Canvas camera={{ position: [0, big ? 13 : 15, big ? 15 : 17], fov: 45 }} dpr={[1, 1.75]} style={{ background: big ? 'linear-gradient(#DDF4FF,#8fd6ff)' : undefined }}>
      <ambientLight intensity={0.9} /><directionalLight position={[8, 14, 6]} intensity={1.6} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]}><planeGeometry args={[30, 18]} /><meshStandardMaterial color="#DDF4FF" /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}><planeGeometry args={[24, 14]} /><meshStandardMaterial color="#EEF9FF" /></mesh>
      {blocks.map((b) => <Building key={b.id} b={b} dest={to?.id === b.id} onPick={onPick} big={big} />)}
      <Extras />
      <Ping x={from.x} z={from.z} />
      {pts.length > 1 && <><Line points={pts.map(([x, z]) => [x, 0.14, z] as [number, number, number])} color="#0055C8" lineWidth={5} /><Arrow pts={pts} /></>}
      <OrbitControls enablePan enableZoom maxPolarAngle={Math.PI / 2.1} minDistance={6} maxDistance={32} autoRotate={!big && !to} autoRotateSpeed={0.5} />
    </Canvas>
  )
}
