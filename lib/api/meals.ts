import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { MEAL_TYPES } from '@/lib/types'
import { autoPlanName } from '@/lib/meal-plan-name'
import { MEAL_SERVICE_TIMES } from '@/lib/meal-times'
import type {
  DailyMealPlan,
  DailyMenuTemplate,
  DayMealHeadcounts,
  MealType,
  RecipeRole,
  ServingTarget,
} from '@/lib/types'

export const RECIPE_ROLE_VALUES = [
  'main',
  'side',
  'salad',
  'sauce',
  'protein',
  'base',
  'vegetarian_alternative',
  'vegan_alternative',
  'extra',
] as const satisfies readonly RecipeRole[]

export const SERVING_TARGET_VALUES = [
  'everyone',
  'eats_all',
  'vegetarian',
  'vegan',
  'vegetarian_and_vegan',
  'custom',
] as const satisfies readonly ServingTarget[]

export const MAX_CALENDAR_DAYS = 62

const mealRecipeInput = z
  .object({
    recipe_id: z.string().uuid().optional(),
    recipe_name: z.string().trim().min(1).max(200).optional(),
    role: z.enum(RECIPE_ROLE_VALUES).optional(),
    serving_target: z.enum(SERVING_TARGET_VALUES).default('everyone'),
    notes: z.string().trim().max(1000).nullable().optional(),
  })
  .refine((v) => v.recipe_id || v.recipe_name, { message: 'Each recipe needs recipe_id or recipe_name.' })

export type MealRecipeInput = z.infer<typeof mealRecipeInput>

const mealsInput = z
  .object({
    breakfast: z.array(mealRecipeInput).max(30).optional(),
    brunch: z.array(mealRecipeInput).max(30).optional(),
    dinner: z.array(mealRecipeInput).max(30).optional(),
  })
  .strict()

export type MealsInput = z.infer<typeof mealsInput>

const planFields = {
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).nullable(),
  active: z.boolean(),
}

export const createMealPlanSchema = z.object({
  name: planFields.name.optional(),
  description: planFields.description.optional(),
  active: planFields.active.optional(),
  meals: mealsInput.optional(),
})

export const updateMealPlanSchema = z
  .object({
    name: planFields.name.optional(),
    description: planFields.description.optional(),
    active: planFields.active.optional(),
    meals: mealsInput.optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Send at least one field to update.' })

const headcountInput = z.object({
  eats_all: z.number().int().min(0).max(500),
  vegetarian: z.number().int().min(0).max(500),
  vegan: z.number().int().min(0).max(500),
})

export const putCalendarDaySchema = z.object({
  meal_plan_id: z.string().uuid().nullable().optional(),
  meals: mealsInput.optional(),
})

export const patchCalendarDaySchema = z
  .object({
    meals: mealsInput.optional(),
    headcounts: z
      .object({
        breakfast: headcountInput.optional(),
        brunch: headcountInput.optional(),
        dinner: headcountInput.optional(),
      })
      .strict()
      .optional(),
  })
  .refine((v) => v.meals || v.headcounts, { message: 'Send meals and/or headcounts.' })

// ---------------------------------------------------------------------------
// Recipe resolution
// ---------------------------------------------------------------------------

type ResolvedMealRecipe = {
  recipe_id: string
  recipe_role: RecipeRole
  serving_target: ServingTarget
  notes: string | null
}

export type ResolveMealsResult =
  | { ok: true; meals: Partial<Record<MealType, ResolvedMealRecipe[]>> }
  | { ok: false; unknown: string[] }

function defaultRole(recipeType: string | null): RecipeRole {
  return (RECIPE_ROLE_VALUES as readonly string[]).includes(recipeType ?? '')
    ? (recipeType as RecipeRole)
    : 'extra'
}

/** Maps recipes given by id or case-insensitive name to assignment rows. */
export async function resolveMealRecipes(meals: MealsInput): Promise<ResolveMealsResult> {
  const supabase = await createClient()
  const { data, error } = await supabase.from('recipes').select('id, name, type')
  if (error) throw error

  const all = (data || []) as { id: string; name: string; type: string | null }[]
  const byId = new Map(all.map((r) => [r.id, r]))
  const byName = new Map(all.map((r) => [r.name.trim().toLowerCase(), r]))

  const unknown: string[] = []
  const resolved: Partial<Record<MealType, ResolvedMealRecipe[]>> = {}

  for (const mealType of MEAL_TYPES) {
    const lines = meals[mealType]
    if (!lines) continue
    resolved[mealType] = []
    for (const line of lines) {
      const recipe = line.recipe_id ? byId.get(line.recipe_id) : byName.get(line.recipe_name!.trim().toLowerCase())
      if (!recipe) {
        unknown.push(line.recipe_id ?? line.recipe_name!)
        continue
      }
      resolved[mealType]!.push({
        recipe_id: recipe.id,
        recipe_role: line.role ?? defaultRole(recipe.type),
        serving_target: line.serving_target,
        notes: line.notes ?? null,
      })
    }
  }

  if (unknown.length > 0) return { ok: false, unknown }
  return { ok: true, meals: resolved }
}

// ---------------------------------------------------------------------------
// Replacing recipes inside meals
// ---------------------------------------------------------------------------

async function replaceRecipes(
  table: 'daily_menu_template_meal_recipes' | 'daily_meal_plan_recipes',
  parentColumn: 'template_meal_id' | 'meal_plan_meal_id',
  mealIdsByType: Partial<Record<MealType, string>>,
  meals: Partial<Record<MealType, ResolvedMealRecipe[]>>,
) {
  const supabase = await createClient()
  for (const mealType of MEAL_TYPES) {
    const rows = meals[mealType]
    const mealId = mealIdsByType[mealType]
    if (!rows || !mealId) continue

    const { error: delError } = await supabase.from(table).delete().eq(parentColumn, mealId)
    if (delError) throw delError
    if (rows.length === 0) continue

    const { error } = await supabase
      .from(table)
      .insert(rows.map((r, order_index) => ({ ...r, [parentColumn]: mealId, order_index })))
    if (error) throw error
  }
}

export async function replaceTemplateMeals(
  template: DailyMenuTemplate,
  meals: Partial<Record<MealType, ResolvedMealRecipe[]>>,
) {
  const ids = Object.fromEntries((template.meals || []).map((m) => [m.meal_type, m.id]))
  await replaceRecipes('daily_menu_template_meal_recipes', 'template_meal_id', ids, meals)
}

export async function replacePlanMeals(plan: DailyMealPlan, meals: Partial<Record<MealType, ResolvedMealRecipe[]>>) {
  const ids = Object.fromEntries((plan.meals || []).map((m) => [m.meal_type, m.id]))
  await replaceRecipes('daily_meal_plan_recipes', 'meal_plan_meal_id', ids, meals)
}

// ---------------------------------------------------------------------------
// Serialization
// ---------------------------------------------------------------------------

type AssignmentLike = {
  id: string
  recipe_id: string
  recipe_role: string
  serving_target: string
  notes: string | null
  recipe?: { name: string; english_name?: string | null; type?: string | null } | null
}

function serializeAssignment(a: AssignmentLike) {
  return {
    assignment_id: a.id,
    recipe_id: a.recipe_id,
    name: a.recipe?.name ?? null,
    english_name: a.recipe?.english_name ?? null,
    recipe_type: a.recipe?.type ?? null,
    role: a.recipe_role,
    serving_target: a.serving_target,
    notes: a.notes,
  }
}

export function serializeMealPlan(t: DailyMenuTemplate) {
  const meals = Object.fromEntries(
    MEAL_TYPES.map((mealType) => {
      const meal = t.meals?.find((m) => m.meal_type === mealType)
      return [
        mealType,
        {
          notes: meal?.notes ?? null,
          prep_day_offset: meal?.prep_day_offset ?? 0,
          recipes: (meal?.recipes || []).map(serializeAssignment),
        },
      ]
    }),
  )
  return {
    id: t.id,
    name: t.name,
    english_name: autoPlanName(t.meals, 'en'),
    description: t.description,
    active: t.active,
    meals,
    created_at: t.created_at,
    updated_at: t.updated_at,
  }
}

export function serializeCalendarDay(date: string, plan: DailyMealPlan | null, expected?: DayMealHeadcounts) {
  const meals = Object.fromEntries(
    MEAL_TYPES.map((mealType) => {
      const meal = plan?.meals?.find((m) => m.meal_type === mealType)
      const exp = expected?.[mealType]
      return [
        mealType,
        {
          time: MEAL_SERVICE_TIMES[mealType],
          headcount: meal
            ? {
                eats_all: meal.headcount_eats_all,
                vegetarian: meal.headcount_vegetarian,
                vegan: meal.headcount_vegan,
                total: meal.headcount_eats_all + meal.headcount_vegetarian + meal.headcount_vegan,
              }
            : null,
          expected_headcount: exp ?? null,
          notes: meal?.notes ?? null,
          recipes: (meal?.recipes || []).map(serializeAssignment),
        },
      ]
    }),
  )
  return {
    date,
    planned: !!plan,
    plan_id: plan?.id ?? null,
    meal_plan: plan?.template
      ? { id: plan.template.id, name: plan.template.name, english_name: autoPlanName(plan.meals, 'en') }
      : null,
    guests: expected?.guests ?? null,
    meals,
  }
}

export function revalidateMealPages(opts: { templateId?: string; dates?: string[] } = {}) {
  revalidatePath('/meal-planner')
  if (opts.templateId) revalidatePath(`/meal-planner/${opts.templateId}`)
  revalidatePath('/meal-calendar')
  for (const d of opts.dates || []) revalidatePath(`/meal-calendar/${d}`)
  revalidatePath('/dashboard')
  revalidatePath('/shopping-list')
}
