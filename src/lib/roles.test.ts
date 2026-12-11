import { describe, it, expect } from 'vitest'
import { homeFor } from './roles'
describe('homeFor', () => {
  it('sends staff to their dashboards by priority', () => {
    expect(homeFor(['patient', 'doctor'])).toBe('/doctor')
    expect(homeFor(['super_admin', 'doctor'])).toBe('/admin')
  })
  it('defaults to the patient portal', () => { expect(homeFor([])).toBe('/portal') })
})
