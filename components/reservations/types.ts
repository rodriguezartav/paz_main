export interface ReservationOptions {
  rooms: { id: string; name: string; room_type: string; building: string | null; default_rate: number }[]
  guests: { id: string; name: string; email: string }[]
  mealPlans: { id: string; name: string }[]
  activities: { id: string; title: string; date: string; start_time: string | null }[]
}

export function formatShortDate(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
}

export function formatActivity(a: { title: string; date: string; start_time: string | null }) {
  return `${a.title} · ${formatShortDate(a.date)}${a.start_time ? ` ${a.start_time.slice(0, 5)}` : ''}`
}

export function formatMoney(n: number) {
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function activitiesInRange<T extends { date: string }>(activities: T[], arrival: string, departure: string) {
  if (!arrival || !departure) return []
  return activities.filter((a) => a.date >= arrival && a.date <= departure)
}
