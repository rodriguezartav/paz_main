import type { NextRequest } from 'next/server'
import { apiError, apiJson, apiOptions, requireApiKey } from '@/lib/api/v1'
import {
  replaceTemplateMeals,
  resolveMealRecipes,
  revalidateMealPages,
  serializeMealPlan,
  updateMealPlanSchema,
} from '@/lib/api/meals'
import {
  deleteDailyMenuTemplate,
  getDailyMenuTemplateById,
  syncTemplateNames,
  updateDailyMenuTemplate,
} from '@/lib/db/daily-meals'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Context = { params: Promise<{ id: string }> }

export function OPTIONS() {
  return apiOptions()
}

export async function GET(request: NextRequest, { params }: Context) {
  const authError = requireApiKey(request)
  if (authError) return authError

  const { id } = await params
  if (!UUID_RE.test(id)) return apiError('INVALID_INPUT', 'id must be a UUID.', 400)

  try {
    const plan = await getDailyMenuTemplateById(id)
    if (!plan) return apiError('NOT_FOUND', 'Meal plan not found.', 404)
    return apiJson({ meal_plan: serializeMealPlan(plan) })
  } catch (error) {
    console.error('GET /api/v1/meal-plans/[id] failed:', error)
    return apiError('INTERNAL_ERROR', 'Failed to load meal plan.', 500)
  }
}

export async function PATCH(request: NextRequest, { params }: Context) {
  const authError = requireApiKey(request)
  if (authError) return authError

  const { id } = await params
  if (!UUID_RE.test(id)) return apiError('INVALID_INPUT', 'id must be a UUID.', 400)

  let json: unknown
  try {
    json = await request.json()
  } catch {
    return apiError('INVALID_INPUT', 'Request body must be valid JSON.', 400)
  }

  const parsed = updateMealPlanSchema.safeParse(json)
  if (!parsed.success) {
    return apiError('INVALID_INPUT', 'Invalid meal plan payload.', 400, parsed.error.flatten())
  }
  const { meals, ...fields } = parsed.data

  try {
    const existing = await getDailyMenuTemplateById(id)
    if (!existing) return apiError('NOT_FOUND', 'Meal plan not found.', 404)

    const resolved = meals ? await resolveMealRecipes(meals) : null
    if (resolved && !resolved.ok) {
      return apiError('UNKNOWN_RECIPE', 'Some recipes do not exist. Use GET /recipes to find them.', 422, {
        unknown: resolved.unknown,
      })
    }

    if (Object.keys(fields).length > 0) await updateDailyMenuTemplate(id, fields)
    if (resolved?.ok) {
      await replaceTemplateMeals(existing, resolved.meals)
      if (!fields.name) await syncTemplateNames([id])
    }

    revalidateMealPages({ templateId: id })
    const plan = await getDailyMenuTemplateById(id)
    return apiJson({ meal_plan: plan ? serializeMealPlan(plan) : { id } })
  } catch (error) {
    console.error('PATCH /api/v1/meal-plans/[id] failed:', error)
    return apiError('INTERNAL_ERROR', 'Failed to update meal plan.', 500)
  }
}

export async function DELETE(request: NextRequest, { params }: Context) {
  const authError = requireApiKey(request)
  if (authError) return authError

  const { id } = await params
  if (!UUID_RE.test(id)) return apiError('INVALID_INPUT', 'id must be a UUID.', 400)

  try {
    const existing = await getDailyMenuTemplateById(id)
    if (!existing) return apiError('NOT_FOUND', 'Meal plan not found.', 404)

    const supabase = await createClient()
    const { data: days, error: daysError } = await supabase
      .from('daily_meal_plans')
      .select('plan_date')
      .eq('template_id', id)
    if (daysError) throw daysError

    await deleteDailyMenuTemplate(id)
    const removedDates = (days || []).map(d => d.plan_date as string)
    revalidateMealPages({ templateId: id, dates: removedDates })
    return apiJson({ deleted: true, id, removed_calendar_dates: removedDates })
  } catch (error) {
    console.error('DELETE /api/v1/meal-plans/[id] failed:', error)
    return apiError('INTERNAL_ERROR', 'Failed to delete meal plan.', 500)
  }
}
