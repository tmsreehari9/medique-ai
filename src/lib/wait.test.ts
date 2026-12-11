import { describe, it, expect } from 'vitest'
import { formatWait } from './wait'
describe('formatWait', () => {
  it('rounds to friendly values', () => { expect(formatWait(3)).toBe('Under 5 minutes'); expect(formatWait(22)).toBe('About 20 minutes'); expect(formatWait(75)).toBe('About 1 h 15 min'); expect(formatWait(60)).toBe('About 1 h') })
  it('handles missing data', () => { expect(formatWait(null)).toBe('Not available') })
})
