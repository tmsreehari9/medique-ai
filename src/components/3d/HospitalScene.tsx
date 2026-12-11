import { useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Float, Environment } from '@react-three/drei'
import type { Group } from 'three'

function Building({ still }: { still: boolean }) {
  const g = useRef<Group>(null)
  useFrame((_, d) => { if (g.current && !still) g.current.rotation.y += d * 0.15 })
  const glass = { color: '#cfe7fb', transparent: true, opacity: 0.55, roughness: 0.05, metalness: 0.2 } as const
  return (
    <group ref={g} rotation={[0.08, -0.6, 0]}>
      <mesh position={[0, -0.05, 0]}><boxGeometry args={[4.2, 0.1, 2.6]} /><meshStandardMaterial color="#eaf3fb" /></mesh>
      <mesh position={[0, 0.9, 0]}><boxGeometry args={[2.2, 1.8, 1.6]} /><meshPhysicalMaterial {...glass} /></mesh>
      <mesh position={[-1.5, 0.55, 0.1]}><boxGeometry args={[1.0, 1.1, 1.3]} /><meshPhysicalMaterial {...glass} /></mesh>
      <mesh position={[1.5, 0.55, 0.1]}><boxGeometry args={[1.0, 1.1, 1.3]} /><meshPhysicalMaterial {...glass} /></mesh>
      <mesh position={[0, 1.95, 0]}><boxGeometry args={[2.3, 0.1, 1.7]} /><meshStandardMaterial color="#0a3d7b" /></mesh>
      {/* medical cross */}
      <group position={[0, 2.5, 0]}>
        <mesh><boxGeometry args={[0.5, 0.15, 0.15]} /><meshStandardMaterial color="#0d9488" emissive="#0d9488" emissiveIntensity={0.4} /></mesh>
        <mesh><boxGeometry args={[0.15, 0.5, 0.15]} /><meshStandardMaterial color="#0d9488" emissive="#0d9488" emissiveIntensity={0.4} /></mesh>
      </group>
    </group>
  )
}

function Crosses({ still }: { still: boolean }) {
  const spots: [number, number, number][] = [[-2.4, 1.8, -0.5], [2.5, 2.2, 0.2], [-1.2, 2.8, 0.8], [1.6, 0.4, 1.4]]
  return <>{spots.map((p, i) => (
    <Float key={i} speed={still ? 0 : 1.2} floatIntensity={still ? 0 : 0.8} position={p}>
      <mesh><boxGeometry args={[0.28, 0.08, 0.08]} /><meshStandardMaterial color="#7dbeee" /></mesh>
      <mesh><boxGeometry args={[0.08, 0.28, 0.08]} /><meshStandardMaterial color="#7dbeee" /></mesh>
    </Float>
  ))}</>
}

export default function HospitalScene({ still = false }: { still?: boolean }) {
  return (
    <Canvas dpr={[1, 1.5]} camera={{ position: [0, 1.8, 6], fov: 38 }} frameloop={still ? 'demand' : 'always'} aria-label="3D model of the hospital building">
      <ambientLight intensity={0.8} />
      <directionalLight position={[4, 6, 3]} intensity={1.2} />
      <Building still={still} />
      <Crosses still={still} />
      <Environment preset="city" />
    </Canvas>
  )
}
