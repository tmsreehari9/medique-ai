// Edit this file to match the real floor plan. Units are about 8 metres each.
export type Block = { id: string; name: string; x: number; z: number; w: number; d: number; h: number; info: string }
export const blocks: Block[] = [
  { id: 'opd', name: 'OPD and Reception', x: -6, z: -3.2, w: 3, d: 2.4, h: 1.6, info: 'Registration, token counter and consultation rooms' },
  { id: 'lab', name: 'Laboratory', x: -2, z: -3.2, w: 3, d: 2.4, h: 1.4, info: 'Sample collection and reports' },
  { id: 'rad', name: 'Radiology', x: 2, z: -3.2, w: 3, d: 2.4, h: 1.4, info: 'X-ray, CT, MRI and ultrasound' },
  { id: 'pharm', name: 'Pharmacy', x: 6, z: -3.2, w: 3, d: 2.4, h: 1.2, info: 'Medicines and billing counter' },
  { id: 'er', name: 'Emergency', x: -6, z: 3.2, w: 3, d: 2.4, h: 1.5, info: 'Emergency care and ambulance bay' },
  { id: 'ward', name: 'Wards', x: -2, z: 3.2, w: 3, d: 2.4, h: 2.6, info: 'General wards and private rooms' },
  { id: 'icu', name: 'ICU and Theatres', x: 2, z: 3.2, w: 3, d: 2.4, h: 2.2, info: 'Intensive care and operation theatres' },
  { id: 'admin', name: 'Administration', x: 6, z: 3.2, w: 3, d: 2.4, h: 1.8, info: 'Offices, billing and records' },
]
export const entrance = { id: 'entrance', name: 'Main Entrance', x: -9.5, z: 0 }
export type Spot = { id: string; name: string; x: number; z: number }
export const spots: Spot[] = [entrance, ...blocks.map((b) => ({ id: b.id, name: b.name, x: b.x, z: b.z }))]
// The door of a block opens onto the central corridor (z = 0).
const door = (s: Spot): [number, number] => (s.id === 'entrance' ? [s.x, 0] : [s.x, s.z < 0 ? -1.2 : 1.2])
export function route(a: Spot, b: Spot): [number, number][] {
  if (a.id === b.id) return []
  const da = door(a), db = door(b)
  const pts: [number, number][] = [[a.x, a.z], da, [da[0], 0], [db[0], 0], db, [b.x, b.z]]
  return pts.filter((p, i) => i === 0 || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1])
}
const M = 8
export function directions(a: Spot, b: Spot): string[] {
  const p = route(a, b)
  if (p.length < 2) return ['You are already here.']
  const out: string[] = [`Start at ${a.name}.`]
  for (let i = 1; i < p.length; i++) {
    const [x0, z0] = p[i - 1], [x1, z1] = p[i]
    const dist = Math.round(Math.hypot(x1 - x0, z1 - z0) * M)
    if (dist === 0) continue
    let turn = ''
    if (i > 1) {
      const [xp, zp] = p[i - 2]
      const cross = (x0 - xp) * (z1 - z0) - (z0 - zp) * (x1 - x0)
      turn = Math.abs(cross) < 1e-6 ? 'Continue straight' : cross > 0 ? 'Turn right' : 'Turn left'
    } else turn = 'Head out'
    out.push(`${turn} and walk about ${dist} m.`)
  }
  out.push(`You have arrived at ${b.name}.`)
  return out
}
