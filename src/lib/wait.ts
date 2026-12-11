export function formatWait(min: number | null | undefined): string {
  if (min == null) return 'Not available'
  if (min < 5) return 'Under 5 minutes'
  if (min < 60) return `About ${Math.round(min / 5) * 5} minutes`
  const h = Math.floor(min / 60), m = Math.round((min % 60) / 5) * 5
  return m === 0 ? `About ${h} h` : `About ${h} h ${m} min`
}
