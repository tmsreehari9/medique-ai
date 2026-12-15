import { describe, it, expect } from 'vitest'
import { formatTokenAnnouncement } from './voice'

describe('formatTokenAnnouncement', () => {
  it('formats waiting-room announcement with doctor and department', () => {
    expect(
      formatTokenAnnouncement({ tokenNumber: 12, doctorName: 'Dr. Arun Nair', department: 'General Medicine' }),
    ).toBe('Token number 12, please proceed to Dr. Arun Nair, General Medicine.')
  })

  it('formats patient-turn announcement cleanly', () => {
    expect(
      formatTokenAnnouncement({ tokenNumber: 7, doctorName: 'Dr. Meera Varma', isPatientTurn: true }),
    ).toBe('Token number 7. It is your turn. Please go to the consultation room for Dr. Meera Varma.')
  })

  it('handles missing doctor metadata', () => {
    expect(formatTokenAnnouncement({ tokenNumber: 3 })).toBe(
      'Token number 3, please proceed to the consultation room.',
    )
  })
})
