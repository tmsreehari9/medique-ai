export interface TriageResult {
  emergency: boolean
  emergencyReason: string | null
  suggestedDepartment: string
}

const EMERGENCY_PATTERNS: { pattern: RegExp; reason: string }[] = [
  { pattern: /\b(chest pain|heart attack|crushing pain|tightness in chest)\b/i, reason: 'Chest pain or suspected cardiac emergency' },
  { pattern: /\b(difficulty breathing|can'?t breathe|shortness of breath|gasping|suffocating)\b/i, reason: 'Severe breathing difficulty' },
  { pattern: /\b(unconscious|fainted|not waking|seizure|fits|convulsion)\b/i, reason: 'Loss of consciousness or seizure' },
  { pattern: /\b(stroke|face droop|slurred speech|sudden weakness|paralysis)\b/i, reason: 'Possible stroke symptoms' },
  { pattern: /\b(severe bleeding|heavy bleeding|vomiting blood|coughing blood)\b/i, reason: 'Severe or uncontrolled bleeding' },
  { pattern: /\b(suicidal|self[- ]harm|overdose|poison)\b/i, reason: 'Acute mental health or poisoning emergency' },
]

const DEPT_RULES: { department: string; keywords: RegExp }[] = [
  { department: 'Cardiology', keywords: /\b(heart|palpitation|bp|blood pressure|hypertension|pulse|cardiac)\b/i },
  { department: 'Neurology', keywords: /\b(headache|migraine|dizzy|vertigo|numbness|tingling|nerve|memory|tremor)\b/i },
  { department: 'Orthopaedics', keywords: /\b(bone|fracture|joint|knee|back pain|spine|shoulder|ankle|sprain|arthritis)\b/i },
  { department: 'Dermatology', keywords: /\b(skin|rash|itch|acne|eczema|allergy spot|hair loss|nail|fungal)\b/i },
  { department: 'ENT', keywords: /\b(ear|hearing|nose|sinus|throat|tonsil|hoarse|sore throat)\b/i },
  { department: 'Ophthalmology', keywords: /\b(eye|vision|blur|cataract|red eye|glasses|tear)\b/i },
  { department: 'Dentistry', keywords: /\b(tooth|teeth|gum|dental|cavity|jaw pain|molar)\b/i },
  { department: 'Paediatrics', keywords: /\b(child|baby|infant|kid|toddler|pediatric|paediatric)\b/i },
  { department: 'Gynaecology', keywords: /\b(period|menstrual|pcos|ovary|uterus|gynec|gynaec|vaginal)\b/i },
  { department: 'Obstetrics', keywords: /\b(pregnan|antenatal|trimester|maternity|delivery)\b/i },
  { department: 'Pulmonology', keywords: /\b(cough|asthma|wheeze|lung|bronchitis|phlegm|snoring)\b/i },
  { department: 'Gastroenterology', keywords: /\b(stomach|acidity|gastric|ulcer|diarrhoea|diarrhea|constipation|liver|abdomen|nausea|vomit)\b/i },
  { department: 'Nephrology', keywords: /\b(kidney|renal|creatinine|dialysis|swelling feet)\b/i },
  { department: 'Urology', keywords: /\b(urine|urinary|uti|bladder|prostate|kidney stone)\b/i },
  { department: 'Endocrinology', keywords: /\b(diabetes|sugar|thyroid|hormone|insulin|pcos)\b/i },
  { department: 'Psychiatry', keywords: /\b(anxiety|depression|insomnia|sleep|panic|stress|mood)\b/i },
  { department: 'Physiotherapy', keywords: /\b(physio|rehab|stiff|muscle recovery|posture)\b/i },
  { department: 'General Surgery', keywords: /\b(hernia|appendix|gallbladder|lump|abscess|wound|stitch|surgery)\b/i },
]

export function evaluateSymptoms(text: string): TriageResult {
  const input = text.trim()
  for (const rule of EMERGENCY_PATTERNS) {
    if (rule.pattern.test(input)) {
      return { emergency: true, emergencyReason: rule.reason, suggestedDepartment: 'Emergency Medicine' }
    }
  }
  for (const rule of DEPT_RULES) {
    if (rule.keywords.test(input)) {
      return { emergency: false, emergencyReason: null, suggestedDepartment: rule.department }
    }
  }
  return { emergency: false, emergencyReason: null, suggestedDepartment: 'General Medicine' }
}
