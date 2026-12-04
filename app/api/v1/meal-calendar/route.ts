import type { NextRequest } from 'next/server'
import { apiError, apiJson, apiOptions, isValidDate, requireApiKey, todayInCostaRica } from '@/lib/api/v1'
import { MAX_CALENDAR_DAYS, serializeCalendarDay } from '@/lib/api/meals'
import { getDailyMealPlansInRange, getMealHeadcountsForRange } from '@/lib/db/daily-meals'
import { addDays, eachDateInRange } from '@/lib/meal-dates'

export const dynamic = 'force-dynamic'

export function OPTIONS() {
  return apiOptions()
}

export async function GET(request: NextRequest) {
  const authError = requireApiKey(request)
  if (authError) return authError

  const params = request.nextUrl.searchParams
  const start = params.get('start') || todayInCostaRica()
  const end = params.get('end') || addDays(start, 13)

  if (!isValidDate(start) || !isValidDate(end)) {
    return apiError('INVALID_INPUT', 'start and end must be dates in YYYY-MM-DD format.', 400)
  }
  if (end < start) return apiError('INVALID_INPUT', 'end must be on or after start.', 400)

  const dates = eachDateInRange(start, end)
  if (dates.length > MAX_CALENDAR_DAYS) {
    return apiError('INVALID_INPUT', `A range can cover at most ${MAX_CALENDAR_DAYS} days.`, 400)
  }

  try {
    const [plans, headcounts] = await Promise.all([
      getDailyMealPlansInRange(start, end),
      getMealHeadcountsForRange(start, end),
    ])
    const byDate = new Map(plans.map((p) => [p.plan_date, p]))
    const days = dates.map((d) => serializeCalendarDay(d, byDate.get(d) ?? null, headcounts[d]))
    return apiJson({ start, end, planned_days: plans.length, days })
  } catch (error) {
    console.error('GET /api/v1/meal-calendar failed:', error)
    return apiError('INTERNAL_ERROR', 'Failed to load meal calendar.', 500)
  }
}
