import { describe, it, expect } from 'vitest'
import { password, mobile, registerSchema } from './schemas'

describe('password', () => {
  it('rejects weak passwords', () => { expect(password.safeParse('short1A').success).toBe(false); expect(password.safeParse('alllowercase123').success).toBe(false) })
  it('accepts strong passwords', () => { expect(password.safeParse('Sturdy-Pass-2026').success).toBe(true) })
})
describe('mobile', () => {
  it('accepts Indian numbers', () => { expect(mobile.safeParse('9847012345').success).toBe(true); expect(mobile.safeParse('+91 9847012345').success).toBe(true) })
  it('rejects bad numbers', () => { expect(mobile.safeParse('12345').success).toBe(false) })
})
describe('registerSchema', () => {
  const ok = { full_name: 'Test Patient', date_of_birth: '1990-05-01', gender: 'female', email: 'a@b.co', mobile: '9847012345',
    address: 'Demo address, Kottayam', emergency_contact_name: 'Demo Contact', emergency_contact_phone: '9847012346',
    password: 'Sturdy-Pass-2026', confirm: 'Sturdy-Pass-2026' }
  it('accepts valid input', () => { expect(registerSchema.safeParse(ok).success).toBe(true) })
  it('rejects mismatched passwords', () => { expect(registerSchema.safeParse({ ...ok, confirm: 'x' }).success).toBe(false) })
  it('rejects future birth dates', () => { expect(registerSchema.safeParse({ ...ok, date_of_birth: '2999-01-01' }).success).toBe(false) })
})
