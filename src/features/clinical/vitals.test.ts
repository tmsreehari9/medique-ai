import { describe, it, expect } from 'vitest'
import { validateVitals, emptyVitals, ageFrom } from './vitals'
describe('validateVitals', () => {
  it('accepts empty and plausible values', () => { expect(validateVitals(emptyVitals)).toBeNull(); expect(validateVitals({ ...emptyVitals, systolic: '120', diastolic: '80', spo2: '98' })).toBeNull() })
  it('rejects implausible values', () => { expect(validateVitals({ ...emptyVitals, spo2: '140' })).toMatch(/SpO2/); expect(validateVitals({ ...emptyVitals, pulse_bpm: 'abc' })).toMatch(/Pulse/) })
  it('rejects diastolic above systolic', () => { expect(validateVitals({ ...emptyVitals, systolic: '80', diastolic: '90' })).toMatch(/Diastolic/) })
})
describe('ageFrom', () => {
  it('computes completed years', () => { expect(ageFrom('2000-06-15', new Date('2026-06-14'))).toBe(25); expect(ageFrom('2000-06-15', new Date('2026-06-15'))).toBe(26); expect(ageFrom(null)).toBeNull() })
})
