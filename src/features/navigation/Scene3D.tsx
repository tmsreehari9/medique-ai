import { useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, Html, Line, Edges } from '@react-three/drei'
import type { Group, Mesh } from 'three'
import { blocks, type Spot, route } from './blocks'

function Arrow({ pts }: { pts: [number, number][] }) {
  const g = useRef<Group>(null)
  const t = useRef(0)
  useFrame((_, d) => {
    if (!g.current || pts.length < 2) return
    const seg = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]))
    const total = seg.reduce((a, b) => a + b, 0)
    t.current = (t.current + d * 2.2) % total
    let r = t.current, i = 0
    while (i < seg.length - 1 && r > seg[i]) { r -= seg[i]; i++ }
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], f = seg[i] ? r / seg[i] : 0
    g.current.position.set(x0 + (x1 - x0) * f, 0.55 + Math.sin(performance.now() / 200) * 0.06, z0 + (z1 - z0) * f)
    g.current.rotation.y = Math.atan2(x1 - x0, z1 - z0)
  })
  return <group ref={g}><mesh rotation={[Math.PI / 2, 0, 0]}><coneGeometry args={[0.28, 0.8, 16]} /><meshStandardMaterial color="#22d3ee" emissive="#06b6d4" emissiveIntensity={1.4} /></mesh></group>
}

function Ping({ x, z }: { x: number; z: number }) {
  const r = useRef<Mesh>(null)
  useFrame(() => { if (r.current) { const s = 1 + ((performance.now() / 900) % 1) * 1.6; r.current.scale.set(s, s, 1) } })
  return (
    <group position={[x, 0.05, z]}>
      <mesh ref={r} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.35, 0.45, 32]} /><meshBasicMaterial color="#f43f5e" transparent opacity={0.8} /></mesh>
      <mesh position={[0, 0.6, 0]}><sphereGeometry args={[0.22, 16, 16]} /><meshStandardMaterial color="#f43f5e" emissive="#f43f5e" emissiveIntensity={1} /></mesh>
      <Html position={[0, 1.2, 0]} center><span className="rounded bg-rose-600 px-2 py-0.5 text-xs text-white">You are here</span></Html>
    </group>
  )
}

export default function Scene3D({ from, to, onPick, big }: { from: Spot; to: Spot | null; onPick: (id: string) => void; big: boolean }) {
  const pts = to ? route(from, to) : []
  return (
    <Canvas camera={{ position: [0, big ? 13 : 15, big ? 15 : 17], fov: 45 }} dpr={[1, 1.75]}>
      <ambientLight intensity={0.7} /><pointLight position={[0, 12, 0]} intensity={60} color="#67e8f9" />
      <gridHelper args={[26, 26, '#22d3ee', '#0e7490']} position={[0, -0.01, 0]} />
      {blocks.map((b) => {
        const dest = to?.id === b.id
        return (
          <group key={b.id} position={[b.x, b.h / 2, b.z]} onClick={(e) => { e.stopPropagation(); onPick(b.id) }}>
            <mesh><boxGeometry args={[b.w, b.h, b.d]} /><meshStandardMaterial color={dest ? '#f59e0b' : '#38bdf8'} transparent opacity={dest ? 0.55 : 0.28} emissive={dest ? '#f59e0b' : '#0ea5e9'} emissiveIntensity={0.5} /><Edges color={dest ? '#fbbf24' : '#a5f3fc'} /></mesh>
            <Html position={[0, b.h / 2 + 0.4, 0]} center distanceFactor={big ? 14 : 18}><span className="whitespace-nowrap rounded bg-slate-900/80 px-1.5 py-0.5 text-[11px] text-cyan-100">{b.name}</span></Html>
          </group>
        )
      })}
      <Ping x={from.x} z={from.z} />
      {pts.length > 1 && <><Line points={pts.map(([x, z]) => [x, 0.15, z] as [number, number, number])} color="#22d3ee" lineWidth={4} /><Arrow pts={pts} /></>}
      <OrbitControls enablePan enableZoom maxPolarAngle={Math.PI / 2.1} minDistance={6} maxDistance={32} autoRotate={!big && !to} autoRotateSpeed={0.6} />
    </Canvas>
  )
}
