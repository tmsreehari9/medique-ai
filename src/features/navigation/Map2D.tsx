import { blocks, route, type Spot } from './blocks'

export default function Map2D({ from, to, onPick }: { from: Spot; to: Spot | null; onPick: (id: string) => void }) {
  const pts = to ? route(from, to) : []
  const X = (x: number) => (x + 12) * 20, Z = (z: number) => (z + 6) * 20
  return (
    <svg viewBox="0 0 480 240" className="h-full w-full" role="img" aria-label="Hospital floor plan">
      <rect x="0" y="0" width="480" height="240" fill="rgb(8 47 73 / .4)" />
      <rect x={X(-10.5)} y={Z(-0.4)} width={21 * 20} height="16" fill="rgb(34 211 238 / .15)" />
      {blocks.map((b) => (
        <g key={b.id} onClick={() => onPick(b.id)} style={{ cursor: 'pointer' }}>
          <rect x={X(b.x - b.w / 2)} y={Z(b.z - b.d / 2)} width={b.w * 20} height={b.d * 20} rx="4" fill={to?.id === b.id ? '#f59e0b' : '#0ea5e9'} fillOpacity=".4" stroke="#a5f3fc" />
          <text x={X(b.x)} y={Z(b.z) + 3} textAnchor="middle" fontSize="8" fill="#e0f2fe">{b.name}</text>
        </g>
      ))}
      {pts.length > 1 && <polyline points={pts.map(([x, z]) => `${X(x)},${Z(z)}`).join(' ')} fill="none" stroke="#22d3ee" strokeWidth="3" strokeDasharray="6 4" />}
      <circle cx={X(from.x)} cy={Z(from.z)} r="6" fill="#f43f5e"><animate attributeName="r" values="5;10;5" dur="1.4s" repeatCount="indefinite" /></circle>
      <text x={X(from.x)} y={Z(from.z) - 10} textAnchor="middle" fontSize="8" fill="#fecdd3">You are here</text>
    </svg>
  )
}
