import { describe, it, expect } from 'vitest'
import { slugify, timeIST } from './slug'
describe('slugify', () => {
  it('makes url-safe slugs', () => { expect(slugify('Ear, Nose & Throat')).toBe('ear-nose-and-throat'); expect(slugify('  General  Medicine ')).toBe('general-medicine') })
})
describe('timeIST', () => {
  it('formats in Kolkata time', () => { expect(timeIST('2026-12-14T03:30:00Z').toLowerCase()).toBe('9:00 am') })
})
