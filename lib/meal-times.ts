import { MEAL_TYPES, type MealType } from '@/lib/types'

/** Service times (HH:MM, Costa Rica). Also used to decide if a guest is on site for a meal. */
export const MEAL_SERVICE_TIMES: Record<MealType, string> = {
  breakfast: '07:00',
  brunch: '11:30',
  dinner: '18:00',
}

export const MEAL_LABELS: Record<MealType, string> = {
  breakfast: 'Breakfast',
  brunch: 'Brunch',
  dinner: 'Dinner',
}

/** The meal guests should look at now. A meal stays "next up" until an hour after service starts. */
export function getNextMealType(now: Date = new Date()): MealType | undefined {
  const hhmm = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Costa_Rica',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now)
  return MEAL_TYPES.find((t) => {
    const [h, m] = MEAL_SERVICE_TIMES[t].split(':').map(Number)
    return hhmm < `${String(h + 1).padStart(2, '0')}:${String(m).padStart(2, '0')}`
  })
}

export function formatMealTime(mealType: MealType): string {
  const [h, m] = MEAL_SERVICE_TIMES[mealType].split(':').map(Number)
  const hour12 = h % 12 || 12
  return `${hour12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}
