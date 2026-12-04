import type { NextRequest } from 'next/server'
import { apiError, apiJson, apiOptions, isValidDate, requireApiKey, todayInCostaRica } from '@/lib/api/v1'
import { getDailyMealPlansInRange } from '@/lib/db/daily-meals'
import { addDays, eachDateInRange } from '@/lib/meal-dates'
import { MEAL_TYPES, type DailyMealPlan } from '@/lib/types'
import { autoPlanName } from '@/lib/meal-plan-name'
import { MEAL_SERVICE_TIMES } from '@/lib/meal-times'

export const dynamic = 'force-dynamic'

const DEFAULT_DAYS = 8
const MAX_DAYS = 31

export function OPTIONS() {
  return apiOptions()
}

function weekday(date: string) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' })
}

function serializeMenuDay(date: string, plan: DailyMealPlan | null) {
  const meals = Object.fromEntries(
    MEAL_TYPES.map((mealType) => {
      const meal = plan?.meals?.find((m) => m.meal_type === mealType)
      const dishes = (meal?.recipes || [])
        .filter((a) => a.recipe)
        .map((a) => ({
          recipe_id: a.recipe_id,
          name: a.recipe!.name,
          english_name: a.recipe!.english_name ?? null,
          description: a.recipe!.description ?? null,
          type: a.recipe!.type ?? null,
          role: a.recipe_role,
          serving_target: a.serving_target,
          vegetarian: !!a.recipe!.suitable_for_vegetarian,
          vegan: !!a.recipe!.suitable_for_vegan,
        }))
      return [mealType, { time: MEAL_SERVICE_TIMES[mealType], notes: meal?.notes ?? null, dishes }]
    }),
  )
  return {
    date,
    weekday: weekday(date),
    published: !!plan,
    name: plan?.template ? plan.template.name : null,
    english_name: plan?.template ? autoPlanName(plan.meals, 'en') : null,
    meals,
  }
}

export async function GET(request: NextRequest) {
  const authError = requireApiKey(request)
  if (authError) return authError

  const params = request.nextUrl.searchParams
  const start = params.get('start') || todayInCostaRica()
  const daysParam = params.get('days')
  const days = daysParam === null ? DEFAULT_DAYS : Number(daysParam)

  if (!isValidDate(start)) {
    return apiError('INVALID_INPUT', 'start must be a date in YYYY-MM-DD format.', 400)
  }
  if (!Number.isInteger(days) || days < 1 || days > MAX_DAYS) {
    return apiError('INVALID_INPUT', `days must be an integer between 1 and ${MAX_DAYS}.`, 400)
  }

  const end = addDays(start, days - 1)

  try {
    const plans = await getDailyMealPlansInRange(start, end)
    const byDate = new Map(plans.map((p) => [p.plan_date, p]))
    return apiJson({
      start,
      end,
      generated_at: new Date().toISOString(),
      days: eachDateInRange(start, end).map((d) => serializeMenuDay(d, byDate.get(d) ?? null)),
    })
  } catch (error) {
    console.error('GET /api/v1/menu failed:', error)
    return apiError('INTERNAL_ERROR', 'Failed to load menu.', 500)
  }
}
