import type { ReservationProduct } from '@/lib/types'

export interface ReservationOptions {
  rooms: { id: string; name: string; room_type: string; building: string | null; nightly_rate: number }[]
  guests: { id: string; name: string; email: string }[]
  products: ReservationProduct[]
}

export const CATEGORY_LABEL: Record<ReservationProduct['category'], string> = {
  meal_plan: 'Meal plan',
  activity_plan: 'Activity plan',
}

export function formatShortDate(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
}

export function formatMoney(n: number) {
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

export function priceUnitLabel(unit: ReservationProduct['price_unit']) {
  return unit === 'per_night' ? 'per guest / night' : 'per guest / stay'
}

export function productQuantity(unit: ReservationProduct['price_unit'], nights: number) {
  return unit === 'per_night' ? Math.max(1, nights) : 1
}
