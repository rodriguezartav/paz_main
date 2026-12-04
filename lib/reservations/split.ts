/** Splits a total into `parts` cent-exact shares; leftover cents go to the first shares. */
export function splitEvenly(total: number, parts: number): number[] {
  if (parts <= 0) return []
  const cents = Math.round(total * 100)
  const base = Math.floor(cents / parts)
  const remainder = cents - base * parts
  return Array.from({ length: parts }, (_, i) => (base + (i < remainder ? 1 : 0)) / 100)
}

export function nightsBetween(arrival: string, departure: string): number {
  const ms = new Date(`${departure}T00:00:00Z`).getTime() - new Date(`${arrival}T00:00:00Z`).getTime()
  return Math.max(0, Math.round(ms / 86_400_000))
}
