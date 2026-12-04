import type { NextRequest } from 'next/server'
import { apiError, apiJson, apiOptions, requireApiKey } from '@/lib/api/v1'
import {
  createMealPlanSchema,
  replaceTemplateMeals,
  resolveMealRecipes,
  revalidateMealPages,
  serializeMealPlan,
} from '@/lib/api/meals'
import {
  createDailyMenuTemplate,
  getDailyMenuTemplateById,
  getDailyMenuTemplates,
  syncTemplateNames,
  updateDailyMenuTemplate,
} from '@/lib/db/daily-meals'
import { UNTITLED_PLAN_NAME } from '@/lib/meal-plan-name'

export const dynamic = 'force-dynamic'

export function OPTIONS() {
  return apiOptions()
}

export async function GET(request: NextRequest) {
  const authError = requireApiKey(request)
  if (authError) return authError

  const q = request.nextUrl.searchParams.get('q')?.trim().toLowerCase()
  const active = request.nextUrl.searchParams.get('active')
  const recipeId = request.nextUrl.searchParams.get('recipe_id')

  try {
    let plans = await getDailyMenuTemplates()
    if (q) plans = plans.filter((p) => p.name.toLowerCase().includes(q))
    if (active === 'true' || active === 'false') plans = plans.filter((p) => p.active === (active === 'true'))
    if (recipeId) {
      plans = plans.filter((p) => p.meals?.some((m) => m.recipes?.some((r) => r.recipe_id === recipeId)))
    }
    return apiJson({ count: plans.length, meal_plans: plans.map(serializeMealPlan) })
  } catch (error) {
    console.error('GET /api/v1/meal-plans failed:', error)
    return apiError('INTERNAL_ERROR', 'Failed to load meal plans.', 500)
  }
}

export async function POST(request: NextRequest) {
  const authError = requireApiKey(request)
  if (authError) return authError

  let json: unknown
  try {
    json = await request.json()
  } catch {
    return apiError('INVALID_INPUT', 'Request body must be valid JSON.', 400)
  }

  const parsed = createMealPlanSchema.safeParse(json)
  if (!parsed.success) {
    return apiError('INVALID_INPUT', 'Invalid meal plan payload.', 400, parsed.error.flatten())
  }
  const { name, description, active, meals } = parsed.data

  try {
    const resolved = meals ? await resolveMealRecipes(meals) : null
    if (resolved && !resolved.ok) {
      return apiError('UNKNOWN_RECIPE', 'Some recipes do not exist. Use GET /recipes to find them.', 422, {
        unknown: resolved.unknown,
      })
    }

    const created = await createDailyMenuTemplate({ name: name ?? UNTITLED_PLAN_NAME, description: description ?? null })
    if (active === false) await updateDailyMenuTemplate(created.id, { active: false })
    if (resolved?.ok) await replaceTemplateMeals(created, resolved.meals)
    if (!name) await syncTemplateNames([created.id])

    revalidateMealPages({ templateId: created.id })
    const plan = await getDailyMenuTemplateById(created.id)
    return apiJson({ meal_plan: plan ? serializeMealPlan(plan) : { id: created.id } }, 201)
  } catch (error) {
    console.error('POST /api/v1/meal-plans failed:', error)
    return apiError('INTERNAL_ERROR', 'Failed to create meal plan.', 500)
  }
}
