import type { NextRequest } from 'next/server'
import { apiError, apiJson, apiOptions, isValidDate, requireApiKey } from '@/lib/api/v1'
import {
  patchCalendarDaySchema,
  putCalendarDaySchema,
  replacePlanMeals,
  resolveMealRecipes,
  revalidateMealPages,
  serializeCalendarDay,
} from '@/lib/api/meals'
import {
  assignTemplateToDate,
  deleteDailyMealPlanByDate,
  getDailyMealPlanByDate,
  getDailyMenuTemplateById,
  getMealHeadcountsForRange,
  updateDailyPlanMealHeadcounts,
} from '@/lib/db/daily-meals'
import { MEAL_TYPES } from '@/lib/types'

export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ date: string }> }

export function OPTIONS() {
  return apiOptions()
}

async function readBody(request: NextRequest): Promise<{ ok: true; json: unknown } | { ok: false }> {
  try {
    return { ok: true, json: await request.json() }
  } catch {
    return { ok: false }
  }
}

async function dayResponse(date: string, status = 200) {
  const [plan, headcounts] = await Promise.all([getDailyMealPlanByDate(date), getMealHeadcountsForRange(date, date)])
  return apiJson({ day: serializeCalendarDay(date, plan, headcounts[date]) }, status)
}

function unknownRecipes(unknown: string[]) {
  return apiError('UNKNOWN_RECIPE', 'Some recipes do not exist. Use GET /recipes to find them.', 422, { unknown })
}

export async function GET(request: NextRequest, { params }: Context) {
  const authError = requireApiKey(request)
  if (authError) return authError

  const { date } = await params
  if (!isValidDate(date)) return apiError('INVALID_INPUT', 'date must be in YYYY-MM-DD format.', 400)

  try {
    return await dayResponse(date)
  } catch (error) {
    console.error('GET /api/v1/meal-calendar/[date] failed:', error)
    return apiError('INTERNAL_ERROR', 'Failed to load day.', 500)
  }
}

/** Creates or replaces the plan for a date, optionally from a meal plan template. */
export async function PUT(request: NextRequest, { params }: Context) {
  const authError = requireApiKey(request)
  if (authError) return authError

  const { date } = await params
  if (!isValidDate(date)) return apiError('INVALID_INPUT', 'date must be in YYYY-MM-DD format.', 400)

  const body = await readBody(request)
  if (!body.ok) return apiError('INVALID_INPUT', 'Request body must be valid JSON.', 400)
  const parsed = putCalendarDaySchema.safeParse(body.json)
  if (!parsed.success) {
    return apiError('INVALID_INPUT', 'Invalid calendar day payload.', 400, parsed.error.flatten())
  }
  const { meal_plan_id, meals } = parsed.data

  try {
    if (meal_plan_id && !(await getDailyMenuTemplateById(meal_plan_id))) {
      return apiError('NOT_FOUND', 'Meal plan not found.', 404)
    }
    const resolved = meals ? await resolveMealRecipes(meals) : null
    if (resolved && !resolved.ok) return unknownRecipes(resolved.unknown)

    const plan = await assignTemplateToDate(date, meal_plan_id ?? null)
    if (resolved?.ok) await replacePlanMeals(plan, resolved.meals)

    revalidateMealPages({ dates: [date] })
    return await dayResponse(date)
  } catch (error) {
    console.error('PUT /api/v1/meal-calendar/[date] failed:', error)
    return apiError('INTERNAL_ERROR', 'Failed to plan day.', 500)
  }
}

/** Edits recipes and/or headcounts of an already planned day. */
export async function PATCH(request: NextRequest, { params }: Context) {
  const authError = requireApiKey(request)
  if (authError) return authError

  const { date } = await params
  if (!isValidDate(date)) return apiError('INVALID_INPUT', 'date must be in YYYY-MM-DD format.', 400)

  const body = await readBody(request)
  if (!body.ok) return apiError('INVALID_INPUT', 'Request body must be valid JSON.', 400)
  const parsed = patchCalendarDaySchema.safeParse(body.json)
  if (!parsed.success) {
    return apiError('INVALID_INPUT', 'Invalid calendar day payload.', 400, parsed.error.flatten())
  }
  const { meals, headcounts } = parsed.data

  try {
    const plan = await getDailyMealPlanByDate(date)
    if (!plan) return apiError('NOT_FOUND', 'This day has no plan yet. Create it with PUT first.', 404)

    const resolved = meals ? await resolveMealRecipes(meals) : null
    if (resolved && !resolved.ok) return unknownRecipes(resolved.unknown)

    if (resolved?.ok) await replacePlanMeals(plan, resolved.meals)
    if (headcounts) {
      for (const mealType of MEAL_TYPES) {
        const hc = headcounts[mealType]
        const meal = plan.meals?.find((m) => m.meal_type === mealType)
        if (!hc || !meal) continue
        await updateDailyPlanMealHeadcounts(meal.id, {
          headcount_eats_all: hc.eats_all,
          headcount_vegetarian: hc.vegetarian,
          headcount_vegan: hc.vegan,
        })
      }
    }

    revalidateMealPages({ dates: [date] })
    return await dayResponse(date)
  } catch (error) {
    console.error('PATCH /api/v1/meal-calendar/[date] failed:', error)
    return apiError('INTERNAL_ERROR', 'Failed to update day.', 500)
  }
}

/** Clears the plan for a date. The daily meal plan it came from is not affected. */
export async function DELETE(request: NextRequest, { params }: Context) {
  const authError = requireApiKey(request)
  if (authError) return authError

  const { date } = await params
  if (!isValidDate(date)) return apiError('INVALID_INPUT', 'date must be in YYYY-MM-DD format.', 400)

  try {
    const plan = await getDailyMealPlanByDate(date)
    if (!plan) return apiError('NOT_FOUND', 'This day has no plan.', 404)

    await deleteDailyMealPlanByDate(date)
    revalidateMealPages({ dates: [date] })
    return apiJson({ deleted: true, date })
  } catch (error) {
    console.error('DELETE /api/v1/meal-calendar/[date] failed:', error)
    return apiError('INTERNAL_ERROR', 'Failed to clear day.', 500)
  }
}
