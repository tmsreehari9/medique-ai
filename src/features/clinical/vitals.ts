export interface VitalsInput { temperature_c: string; pulse_bpm: string; resp_rate: string; systolic: string; diastolic: string; spo2: string; weight_kg: string; height_cm: string }
export const emptyVitals: VitalsInput = { temperature_c: '', pulse_bpm: '', resp_rate: '', systolic: '', diastolic: '', spo2: '', weight_kg: '', height_cm: '' }

const RANGES: Record<keyof VitalsInput, [number, number, string]> = {
  temperature_c: [30, 45, 'Temperature'], pulse_bpm: [20, 260, 'Pulse'], resp_rate: [4, 80, 'Respiratory rate'],
  systolic: [40, 300, 'Systolic pressure'], diastolic: [20, 200, 'Diastolic pressure'], spo2: [40, 100, 'SpO2'],
  weight_kg: [0.3, 400, 'Weight'], height_cm: [20, 260, 'Height'],
}
// Returns an error message, or null when every filled value is plausible. Mirrors the database CHECK constraints.
export function validateVitals(v: VitalsInput): string | null {
  for (const k of Object.keys(RANGES) as (keyof VitalsInput)[]) {
    if (v[k].trim() === '') continue
    const n = Number(v[k]); const [lo, hi, name] = RANGES[k]
    if (!Number.isFinite(n) || n < lo || n > hi) return `${name} must be between ${lo} and ${hi}.`
  }
  if (v.systolic && v.diastolic && Number(v.diastolic) >= Number(v.systolic)) return 'Diastolic pressure must be lower than systolic.'
  return null
}
export function ageFrom(dob: string | null, now = new Date()): number | null {
  if (!dob) return null
  const d = new Date(dob); let a = now.getFullYear() - d.getFullYear()
  if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) a--
  return a
}
