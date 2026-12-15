import { describe, it, expect } from 'vitest'
import { evaluateSymptoms } from './triage'

describe('evaluateSymptoms', () => {
  it('flags urgent emergency symptoms and stops routine booking', () => {
    const res = evaluateSymptoms('I have severe chest pain and difficulty breathing')
    expect(res.emergency).toBe(true)
    expect(res.suggestedDepartment).toBe('Emergency Medicine')
  })

  it('suggests specific specialization for routine symptoms', () => {
    expect(evaluateSymptoms('My knee joint hurts when walking').suggestedDepartment).toBe('Orthopaedics')
    expect(evaluateSymptoms('Skin rash and itching since 3 days').suggestedDepartment).toBe('Dermatology')
  })

  it('falls back to General Medicine for general fever/cold', () => {
    const res = evaluateSymptoms('Mild fever and body ache since yesterday')
    expect(res.emergency).toBe(false)
    expect(res.suggestedDepartment).toBe('General Medicine')
  })
})
