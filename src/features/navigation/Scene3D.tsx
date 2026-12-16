import { useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, Html, Line, RoundedBox } from '@react-three/drei'
import { CatmullRomCurve3, Vector3 } from 'three'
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
  const s = b.z < 0 ? 1 : -1
  return (
    <group position={[b.x, b.h / 2, b.z]} onClick={(e) => { e.stopPropagation(); onPick(b.id) }}>
      <RoundedBox args={[b.w, b.h, b.d]} radius={0.12} smoothness={4}><meshStandardMaterial color={dest ? TEAL : WALL} transparent opacity={OP} /></RoundedBox>
      <Windows b={b} />
      <RoundedBox args={[b.w + 0.16, 0.14, b.d + 0.16]} radius={0.06} smoothness={3} position={[0, b.h / 2 + 0.07, 0]}><meshStandardMaterial color={dest ? '#008F89' : BLUE} /></RoundedBox>
      <mesh position={[b.w * 0.25, b.h / 2 + 0.28, 0]}><boxGeometry args={[0.5, 0.3, 0.4]} /><meshStandardMaterial color="#cbd5e1" /></mesh>
      <RoundedBox args={[1.1, 0.14, 0.7]} radius={0.05} position={[0, -b.h / 2 + 0.75, s * (b.d / 2 + 0.3)]}><meshStandardMaterial color={NAVY} /></RoundedBox>
      <RoundedBox args={[0.8, 0.6, 0.12]} radius={0.04} position={[0, -b.h / 2 + 0.3, s * (b.d / 2 + 0.02)]}><meshStandardMaterial color={TEAL} transparent opacity={0.85} /></RoundedBox>
      <Html position={[0, b.h / 2 + 0.7, 0]} center zIndexRange={[5, 0]} distanceFactor={big ? 14 : 18} style={{ pointerEvents: 'none' }}>
        <span className="whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-semibold text-white" style={{ background: dest ? '#008F89' : NAVY }}>{b.name}</span>
      </Html>
    </group>
  )
}

// A smooth, flat road or footpath that follows a curve.
function Road({ pts, w, color, y = 0.03 }: { pts: [number, number][]; w: number; color: string; y?: number }) {
  const curve = new CatmullRomCurve3(pts.map(([x, z]) => new Vector3(x, 0, z)), false, 'catmullrom', 0.5)
  return <mesh position={[0, y, 0]} scale={[1, 0.06, 1]}><tubeGeometry args={[curve, 60, w / 2, 8, false]} /><meshStandardMaterial color={color} /></mesh>
}
const Tree = ({ x, z, k = 0 }: { x: number; z: number; k?: number }) => (
  <group position={[x, 0, z]}>
    <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.06, 0.09, 0.5, 8]} /><meshStandardMaterial color="#7c5a3a" /></mesh>
    {k % 2 ? <mesh position={[0, 0.85, 0]}><sphereGeometry args={[0.45, 12, 12]} /><meshStandardMaterial color="#3fa86a" /></mesh>
      : <mesh position={[0, 0.9, 0]}><coneGeometry args={[0.4, 1, 12]} /><meshStandardMaterial color="#2f9e6b" /></mesh>}
  </group>
)
const Bench = ({ x, z, r = 0 }: { x: number; z: number; r?: number }) => (
  <group position={[x, 0.18, z]} rotation={[0, r, 0]}>
    <mesh><boxGeometry args={[0.7, 0.06, 0.22]} /><meshStandardMaterial color="#8b5e3c" /></mesh>
    <mesh position={[0, 0.16, -0.1]}><boxGeometry args={[0.7, 0.18, 0.04]} /><meshStandardMaterial color="#8b5e3c" /></mesh>
    {[-0.28, 0.28].map((o) => <mesh key={o} position={[o, -0.09, 0]}><boxGeometry args={[0.05, 0.18, 0.2]} /><meshStandardMaterial color="#334155" /></mesh>)}
  </group>
)
const CAR = ['#ffffff', '#0055C8', '#94a3b8', '#e11d48', '#00B8B0', '#1e293b']

function Compound() {
  const wall = '#e6edf5'
  const post = []
  for (let x = -17; x <= 14; x += 4) { post.push([x, -10], [x, 10]) }
  for (let z = -10; z <= 10; z += 4) { post.push([-17, z], [14, z]) }
  return (
    <>
      {/* lawn, paved compound, outside roads */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]}><planeGeometry args={[60, 42]} /><meshStandardMaterial color="#9fd6a0" /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-1.5, -0.02, 0]}><planeGeometry args={[31, 20]} /><meshStandardMaterial color="#DDF4FF" /></mesh>
      <mesh position={[-21, 0, 0]}><boxGeometry args={[4, 0.04, 40]} /><meshStandardMaterial color="#3b4252" /></mesh>
      <mesh position={[-3, 0, 14]}><boxGeometry args={[50, 0.04, 4]} /><meshStandardMaterial color="#3b4252" /></mesh>
      {Array.from({ length: 9 }, (_, i) => <mesh key={i} position={[-21, 0.03, -17 + i * 4.2]}><boxGeometry args={[0.1, 0.01, 1.8]} /><meshStandardMaterial color="#f8fafc" /></mesh>)}
      {Array.from({ length: 11 }, (_, i) => <mesh key={i} position={[-26 + i * 4.6, 0.03, 14]}><boxGeometry args={[1.8, 0.01, 0.1]} /><meshStandardMaterial color="#f8fafc" /></mesh>)}
      {/* boundary wall with a gate gap on the west side */}
      <mesh position={[-1.5, 0.3, -10]}><boxGeometry args={[31, 0.6, 0.2]} /><meshStandardMaterial color={wall} /></mesh>
      <mesh position={[-1.5, 0.3, 10]}><boxGeometry args={[31, 0.6, 0.2]} /><meshStandardMaterial color={wall} /></mesh>
      <mesh position={[14, 0.3, 0]}><boxGeometry args={[0.2, 0.6, 20]} /><meshStandardMaterial color={wall} /></mesh>
      <mesh position={[-17, 0.3, -6]}><boxGeometry args={[0.2, 0.6, 8]} /><meshStandardMaterial color={wall} /></mesh>
      <mesh position={[-17, 0.3, 6]}><boxGeometry args={[0.2, 0.6, 8]} /><meshStandardMaterial color={wall} /></mesh>
      {post.filter(([x, z]) => !(x === -17 && Math.abs(z) < 3)).map(([x, z]) => <mesh key={`${x},${z}`} position={[x, 0.4, z]}><boxGeometry args={[0.32, 0.8, 0.32]} /><meshStandardMaterial color={NAVY} /></mesh>)}
      {/* main gate */}
      {[-2, 2].map((z) => <RoundedBox key={z} args={[0.5, 1.5, 0.5]} radius={0.08} position={[-17, 0.75, z]}><meshStandardMaterial color={NAVY} /></RoundedBox>)}
      <mesh position={[-17, 1.55, 0]}><boxGeometry args={[0.4, 0.3, 4.5]} /><meshStandardMaterial color={BLUE} /></mesh>
      <Html position={[-17, 2.1, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}><span className="whitespace-nowrap rounded-md bg-[#003B7A] px-2 py-0.5 text-[11px] font-semibold text-white">Main Gate</span></Html>
      {/* driveway and ring road, curved like real hospital roads */}
      <Road pts={[[-19, 0], [-16, 0], [-13, 0.4], [-9.5, 0]]} w={2.2} color="#4b5563" />
      <Road pts={[[-13, 0.2], [-12.5, 4], [-10, 7.4], [-3, 8], [4, 7.6], [10, 5], [12, 0], [10, -5], [4, -7.6], [-3, -8], [-10, -7.4], [-12.5, -4], [-13, -0.2]]} w={1.5} color="#6b7280" y={0.025} />
      <Road pts={[[9.5, 0], [10.2, 0.6], [11, 1.4]]} w={0.9} color="#cbd5e1" y={0.05} />
      {/* footpaths branching from the corridor to every door, like veins */}
      {blocks.map((b) => <mesh key={b.id} position={[b.x, 0.05, b.z < 0 ? -0.6 : 0.6]}><boxGeometry args={[0.9, 0.04, 1.2]} /><meshStandardMaterial color="#cbd5e1" /></mesh>)}
      {/* parking with painted bays and cars */}
      <mesh position={[-13, 0.01, -6.3]}><boxGeometry args={[6, 0.02, 4.6]} /><meshStandardMaterial color="#4b5563" /></mesh>
      {Array.from({ length: 7 }, (_, i) => <mesh key={i} position={[-15.4 + i * 0.8, 0.03, -6.3]}><boxGeometry args={[0.05, 0.01, 3.6]} /><meshStandardMaterial color="#f8fafc" /></mesh>)}
      {Array.from({ length: 6 }, (_, i) => i).filter((i) => i !== 2 && i !== 4).map((i) => (
        <RoundedBox key={i} args={[0.5, 0.22, 0.9]} radius={0.08} position={[-15 + i * 0.8, 0.14, -7]}><meshStandardMaterial color={CAR[i % CAR.length]} /></RoundedBox>))}
      <Html position={[-13, 0.9, -6.3]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}><span className="whitespace-nowrap rounded-md bg-[#0055C8] px-2 py-0.5 text-[11px] font-semibold text-white">Parking</span></Html>
      {/* canteen with outdoor tables */}
      <RoundedBox args={[2.6, 1.1, 2]} radius={0.12} position={[11.5, 0.55, 0]}><meshStandardMaterial color="#ffffff" /></RoundedBox>
      <RoundedBox args={[3, 0.14, 2.4]} radius={0.06} position={[11.5, 1.17, 0]}><meshStandardMaterial color={TEAL} /></RoundedBox>
      <mesh position={[11.5, 0.55, -1.05]}><boxGeometry args={[2, 0.4, 0.04]} /><meshStandardMaterial color={BLUE} /></mesh>
      <Html position={[11.5, 1.7, 0]} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}><span className="whitespace-nowrap rounded-md bg-[#00B8B0] px-2 py-0.5 text-[11px] font-semibold text-white">Canteen</span></Html>
      {[[9.2, -2.6], [11, -2.9], [12.8, -2.6]].map(([x, z]) => <group key={x}><mesh position={[x, 0.3, z]}><cylinderGeometry args={[0.3, 0.3, 0.05, 16]} /><meshStandardMaterial color="#f8fafc" /></mesh><mesh position={[x, 0.15, z]}><cylinderGeometry args={[0.05, 0.05, 0.3, 8]} /><meshStandardMaterial color="#334155" /></mesh></group>)}
      {/* benches along the corridor and garden */}
      {[[-8, -0.95, 0], [-4, 0.95, Math.PI], [0, -0.95, 0], [4, 0.95, Math.PI], [8, -0.95, 0], [-11.5, 3, 1.57], [-11.5, -3, 1.57], [8.5, 3.2, Math.PI], [10, 3.6, Math.PI]].map(([x, z, r], i) => <Bench key={i} x={x} z={z} r={r} />)}
      {/* red cross on OPD, helipad, ambulance bay, entrance lobby */}
      <group position={[-6, 1.95, -3.2]}><mesh><boxGeometry args={[0.9, 0.28, 0.28]} /><meshStandardMaterial color="#e11d48" /></mesh><mesh><boxGeometry args={[0.28, 0.9, 0.28]} /><meshStandardMaterial color="#e11d48" /></mesh></group>
      <mesh position={[6, 2.0, 3.2]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.55, 0.75, 32]} /><meshStandardMaterial color={TEAL} /></mesh>
      <RoundedBox args={[3, 0.1, 1.4]} radius={0.04} position={[-6, 0.95, 5.5]}><meshStandardMaterial color="#e11d48" /></RoundedBox>
      {[-7.3, -4.7].map((x) => <mesh key={x} position={[x, 0.45, 6]}><boxGeometry args={[0.1, 0.9, 0.1]} /><meshStandardMaterial color={NAVY} /></mesh>)}
      <RoundedBox args={[1.6, 0.9, 2]} radius={0.1} position={[-9.5, 0.45, 0]}><meshStandardMaterial color={TEAL} transparent opacity={0.8} /></RoundedBox>
      <RoundedBox args={[2.1, 0.1, 2.5]} radius={0.05} position={[-9.5, 0.97, 0]}><meshStandardMaterial color={BLUE} /></RoundedBox>
      <mesh position={[0, 0.04, 0]}><boxGeometry args={[19, 0.08, 1.2]} /><meshStandardMaterial color="#cfe3f7" /></mesh>
      {/* trees inside and outside the wall */}
      {[[-15, -2.5], [-15, 2.5], [-11, 8.6], [-6, 8.8], [-1, 8.6], [5, 8.8], [11, 8.4], [12.6, 5], [12.6, -5], [11, -8.4], [5, -8.8], [-1, -8.6], [-6, -8.8], [-10.5, -9], [-8, -1.6], [8, 1.6], [-4, 6.3], [4, -6.3], [-18.5, 7], [-18.5, -7], [-24, 8], [-24, -8], [-24, 0], [18, 4], [18, -4], [16, 10]].map(([x, z], i) => <Tree key={i} x={x} z={z} k={i} />)}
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
    <Canvas camera={{ position: [-4, big ? 16 : 19, big ? 21 : 25], fov: 45 }} dpr={[1, 1.75]} style={{ background: big ? 'linear-gradient(#DDF4FF,#8fd6ff)' : undefined }}>
      <ambientLight intensity={0.9} /><directionalLight position={[8, 14, 6]} intensity={1.6} />
      <Compound />
      {blocks.map((b) => <Building key={b.id} b={b} dest={to?.id === b.id} onPick={onPick} big={big} />)}
      <Ping x={from.x} z={from.z} />
      {pts.length > 1 && <><Line points={pts.map(([x, z]) => [x, 0.14, z] as [number, number, number])} color="#0055C8" lineWidth={5} /><Arrow pts={pts} /></>}
      <OrbitControls enablePan enableZoom maxPolarAngle={Math.PI / 2.1} minDistance={6} maxDistance={48} autoRotate={!big && !to} autoRotateSpeed={0.5} />
    </Canvas>
  )
}
