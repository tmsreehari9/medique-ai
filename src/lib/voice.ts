export interface TokenAnnouncementInput {
  tokenNumber: number
  doctorName?: string | null
  department?: string | null
  isPatientTurn?: boolean
}

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'
}

export function formatTokenAnnouncement({ tokenNumber, doctorName, department, isPatientTurn }: TokenAnnouncementInput): string {
  const target = [doctorName?.trim(), department?.trim()].filter(Boolean).join(', ')
  if (isPatientTurn) {
    return target
      ? `Token number ${tokenNumber}. It is your turn. Please go to the consultation room for ${target}.`
      : `Token number ${tokenNumber}. It is your turn. Please go to the consultation room.`
  }
  return target
    ? `Token number ${tokenNumber}, please proceed to ${target}.`
    : `Token number ${tokenNumber}, please proceed to the consultation room.`
}

export function playChime(): void {
  if (typeof window === 'undefined') return
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctx) return
  try {
    const ctx = new Ctx()
    const now = ctx.currentTime
    const notes = [880, 1174.66]
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, now + idx * 0.16)
      gain.gain.setValueAtTime(0.001, now + idx * 0.16)
      gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.16 + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + 0.18)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + idx * 0.16)
      osc.stop(now + idx * 0.16 + 0.19)
    })
    setTimeout(() => { void ctx.close().catch(() => undefined) }, 600)
  } catch {
    // Ignore audio errors when autoplay is blocked by the browser.
  }
}

export function announceText(text: string, options?: { chime?: boolean; lang?: string }): boolean {
  if (!isSpeechSupported() || !text.trim()) return false
  const chime = options?.chime ?? true
  const lang = options?.lang ?? 'en-IN'
  if (chime) playChime()
  const speak = () => {
    try {
      window.speechSynthesis.cancel()
      const u = new SpeechSynthesisUtterance(text)
      u.lang = lang
      u.rate = 0.95
      u.pitch = 1
      window.speechSynthesis.speak(u)
    } catch {
      // Ignore speech synthesis errors on restricted browsers.
    }
  }
  if (chime) setTimeout(speak, 340)
  else speak()
  return true
}

export function loadVoiceEnabled(key = 'lifecare_voice_enabled'): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(key) === '1'
  } catch {
    return false
  }
}

export function saveVoiceEnabled(enabled: boolean, key = 'lifecare_voice_enabled'): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, enabled ? '1' : '0')
  } catch {
    // Ignore storage errors in private browsing.
  }
}
