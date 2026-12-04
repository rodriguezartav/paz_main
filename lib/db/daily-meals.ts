import { createClient } from '@/lib/supabase/server'
import type {
  DailyMenuTemplate,
  DailyMenuTemplateMeal,
  DailyMealPlan,
  DailyMealPlanMeal,
  DayMealHeadcounts,
  DietHeadcount,
  MealType,
  WeeklyMealPlanRecipe,
  WeeklyMenuTemplateMealRecipe,
} from '@/lib/types'
import { MEAL_TYPES } from '@/lib/types'

const BASE_BREAKFAST_RECIPE_NAME = 'Desayuno Base'
import { eachDateInRange } from '@/lib/meal-dates'
import { autoPlanName } from '@/lib/meal-plan-name'
import { MEAL_SERVICE_TIMES as MEAL_TIMES } from '@/lib/meal-times'

const TEMPLATE_SELECT = `
  *,
  meals:daily_menu_template_meals (
    *,
    recipes:daily_menu_template_meal_recipes ( *, recipe:recipes (*) )
  )
`

const PLAN_SELECT = `
  *,
  template:daily_menu_templates ( id, name ),
  meals:daily_meal_plan_meals (
    *,
    recipes:daily_meal_plan_recipes ( *, recipe:recipes (*) )
  )
`

function sortTemplate<T extends { meals?: { meal_type: MealType; recipes?: { order_index: number }[] }[] }>(t: T): T {
  t.meals?.sort((a, b) => MEAL_TYPES.indexOf(a.meal_type) - MEAL_TYPES.indexOf(b.meal_type))
  t.meals?.forEach(m => m.recipes?.sort((a, b) => a.order_index - b.order_index))
  return t
}

// ---------------------------------------------------------------------------
// Daily menu templates
// ---------------------------------------------------------------------------

export async function getDailyMenuTemplates(): Promise<DailyMenuTemplate[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('daily_menu_templates')
    .select(TEMPLATE_SELECT)
    .order('name', { ascending: true })
  if (error) throw error
  return (data || []).map(sortTemplate)
}

export async function getDailyMenuTemplateById(id: string): Promise<DailyMenuTemplate | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('daily_menu_templates')
    .select(TEMPLATE_SELECT)
    .eq('id', id)
    .single()
  if (error) return null
  return sortTemplate(data)
}

export async function createDailyMenuTemplate(input: { name: string; description: string | null }): Promise<DailyMenuTemplate> {
  const supabase = await createClient()
  const { data: template, error } = await supabase
    .from('daily_menu_templates')
    .insert({ name: input.name, description: input.description, active: true })
    .select()
    .single()
  if (error) throw error

  const { data: meals, error: mealsError } = await supabase
    .from('daily_menu_template_meals')
    .insert(
      MEAL_TYPES.map((meal_type, order_index) => ({
        daily_menu_template_id: template.id,
        meal_type,
        order_index,
        prep_day_offset: 0,
      }))
    )
    .select('id, meal_type')
  if (mealsError) throw mealsError

  const breakfastMeal = meals?.find((m) => m.meal_type === 'breakfast')
  const { data: baseBreakfast } = await supabase
    .from('recipes')
    .select('id')
    .eq('name', BASE_BREAKFAST_RECIPE_NAME)
    .maybeSingle()
  if (breakfastMeal && baseBreakfast) {
    const { error: baseError } = await supabase.from('daily_menu_template_meal_recipes').insert({
      template_meal_id: breakfastMeal.id,
      recipe_id: baseBreakfast.id,
      order_index: 0,
    })
    if (baseError) throw baseError
  }

  return (await getDailyMenuTemplateById(template.id)) as DailyMenuTemplate
}

export async function updateDailyMenuTemplate(
  id: string,
  updates: Partial<{ name: string; description: string | null; active: boolean }>
): Promise<DailyMenuTemplate> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('daily_menu_templates')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function deleteDailyMenuTemplate(id: string): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase.from('daily_menu_templates').delete().eq('id', id)
  if (error) throw error
}

export async function duplicateDailyMenuTemplate(id: string, newName: string): Promise<DailyMenuTemplate> {
  const supabase = await createClient()
  const original = await getDailyMenuTemplateById(id)
  if (!original) throw new Error('Template not found')

  const { data: copy, error } = await supabase
    .from('daily_menu_templates')
    .insert({ name: newName, description: original.description, active: true })
    .select()
    .single()
  if (error) throw error

  for (const meal of original.meals || []) {
    const { data: newMeal, error: mealError } = await supabase
      .from('daily_menu_template_meals')
      .insert({
        daily_menu_template_id: copy.id,
        meal_type: meal.meal_type,
        prep_day_offset: meal.prep_day_offset,
        order_index: meal.order_index,
        notes: meal.notes,
      })
      .select()
      .single()
    if (mealError) throw mealError

    if (meal.recipes?.length) {
      const { error: recipesError } = await supabase.from('daily_menu_template_meal_recipes').insert(
        meal.recipes.map(r => ({
          template_meal_id: newMeal.id,
          recipe_id: r.recipe_id,
          recipe_role: r.recipe_role,
          serving_target: r.serving_target,
          order_index: r.order_index,
          notes: r.notes,
        }))
      )
      if (recipesError) throw recipesError
    }
  }

  return (await getDailyMenuTemplateById(copy.id)) as DailyMenuTemplate
}

export async function updateDailyTemplateMeal(
  id: string,
  updates: Partial<{ prep_day_offset: number; notes: string | null }>
): Promise<DailyMenuTemplateMeal> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('daily_menu_template_meals')
    .update(updates)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

async function nextOrderIndex(table: string, column: string, parentId: string): Promise<number> {
  const supabase = await createClient()
  const { data } = await supabase
    .from(table)
    .select('order_index')
    .eq(column, parentId)
    .order('order_index', { ascending: false })
    .limit(1)
  return data && data.length > 0 ? data[0].order_index + 1 : 0
}

export async function addRecipeToDailyTemplateMeal(
  templateMealId: string,
  recipeId: string,
  recipeRole: string,
  servingTarget: string
): Promise<WeeklyMenuTemplateMealRecipe> {
  const supabase = await createClient()
  const order_index = await nextOrderIndex('daily_menu_template_meal_recipes', 'template_meal_id', templateMealId)
  const { data, error } = await supabase
    .from('daily_menu_template_meal_recipes')
    .insert({
      template_meal_id: templateMealId,
      recipe_id: recipeId,
      recipe_role: recipeRole,
      serving_target: servingTarget,
      order_index,
    })
    .select('*, recipe:recipes (*)')
    .single()
  if (error) throw error
  await syncTemplateNameForMeal(templateMealId)
  return data
}

export async function removeRecipeFromDailyTemplateMeal(id: string): Promise<void> {
  const supabase = await createClient()
  const { data: assignment } = await supabase
    .from('daily_menu_template_meal_recipes')
    .select('template_meal_id')
    .eq('id', id)
    .single()
  const { error } = await supabase.from('daily_menu_template_meal_recipes').delete().eq('id', id)
  if (error) throw error
  if (assignment) await syncTemplateNameForMeal(assignment.template_meal_id)
}

export async function getTemplateIdsForRecipe(recipeId: string): Promise<string[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('daily_menu_template_meal_recipes')
    .select('meal:daily_menu_template_meals ( daily_menu_template_id )')
    .eq('recipe_id', recipeId)
  if (error) throw error
  const templateIds = new Set<string>()
  for (const row of (data || []) as { meal: { daily_menu_template_id: string } | { daily_menu_template_id: string }[] | null }[]) {
    const meals = Array.isArray(row.meal) ? row.meal : row.meal ? [row.meal] : []
    meals.forEach(m => templateIds.add(m.daily_menu_template_id))
  }
  return [...templateIds]
}

export async function syncTemplateNamesForRecipe(recipeId: string): Promise<void> {
  await syncTemplateNames(await getTemplateIdsForRecipe(recipeId))
}

export async function syncTemplateNames(templateIds: string[]): Promise<void> {
  const supabase = await createClient()
  for (const id of templateIds) {
    const template = await getDailyMenuTemplateById(id)
    if (!template) continue
    const name = autoPlanName(template.meals)
    if (name !== template.name) {
      await supabase
        .from('daily_menu_templates')
        .update({ name, updated_at: new Date().toISOString() })
        .eq('id', template.id)
    }
  }
}

async function syncTemplateNameForMeal(templateMealId: string): Promise<void> {
  const supabase = await createClient()
  const { data: meal } = await supabase
    .from('daily_menu_template_meals')
    .select('daily_menu_template_id')
    .eq('id', templateMealId)
    .single()
  if (!meal) return
  const template = await getDailyMenuTemplateById(meal.daily_menu_template_id)
  if (!template) return
  const name = autoPlanName(template.meals)
  if (name !== template.name) {
    await supabase
      .from('daily_menu_templates')
      .update({ name, updated_at: new Date().toISOString() })
      .eq('id', template.id)
  }
}

// ---------------------------------------------------------------------------
// Guest headcounts per day, derived from stays and check-in/out times
// ---------------------------------------------------------------------------

interface StayRow {
  diet: string | null
  arrival_date: string
  departure_date: string
  check_in_time: string | null
  check_out_time: string | null
}

function emptyHeadcount(): DietHeadcount {
  return { eats_all: 0, vegetarian: 0, vegan: 0, total: 0 }
}

function isPresentForMeal(stay: StayRow, date: string, mealType: MealType): boolean {
  const time = MEAL_TIMES[mealType]
  const checkIn = (stay.check_in_time || '15:00').slice(0, 5)
  const checkOut = (stay.check_out_time || '11:00').slice(0, 5)
  const arrived = stay.arrival_date < date || (stay.arrival_date === date && checkIn <= time)
  const notLeft = stay.departure_date > date || (stay.departure_date === date && checkOut >= time)
  return arrived && notLeft
}

function addDiet(count: DietHeadcount, diet: string | null) {
  if (diet === 'vegan') count.vegan++
  else if (diet === 'vegetarian') count.vegetarian++
  else count.eats_all++
  count.total++
}

export async function getMealHeadcountsForRange(
  startDate: string,
  endDate: string
): Promise<Record<string, DayMealHeadcounts>> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('guests')
    .select('diet, arrival_date, departure_date, check_in_time, check_out_time')
    .lte('arrival_date', endDate)
    .gte('departure_date', startDate)
    .in('status', ['checked_in', 'staying', 'upcoming', 'checked_out'])
  if (error) throw error

  const stays = (data || []) as StayRow[]
  const result: Record<string, DayMealHeadcounts> = {}

  for (const date of eachDateInRange(startDate, endDate)) {
    const breakfast = emptyHeadcount()
    const brunch = emptyHeadcount()
    const dinner = emptyHeadcount()
    let guests = 0
    for (const stay of stays) {
      if (stay.arrival_date > date || stay.departure_date < date) continue
      guests++
      if (isPresentForMeal(stay, date, 'breakfast')) addDiet(breakfast, stay.diet)
      if (isPresentForMeal(stay, date, 'brunch')) addDiet(brunch, stay.diet)
      if (isPresentForMeal(stay, date, 'dinner')) addDiet(dinner, stay.diet)
    }
    result[date] = { breakfast, brunch, dinner, guests }
  }
  return result
}

// ---------------------------------------------------------------------------
// Daily meal plans (one per calendar date)
// ---------------------------------------------------------------------------

function sortPlan(plan: DailyMealPlan): DailyMealPlan {
  return sortTemplate(plan)
}

const PLAN_SELECT_WITH_INGREDIENTS = `
  *,
  template:daily_menu_templates ( id, name ),
  meals:daily_meal_plan_meals (
    *,
    recipes:daily_meal_plan_recipes (
      *,
      recipe:recipes ( *, recipe_ingredients ( *, ingredient:ingredients (*) ) )
    )
  )
`

export async function getDailyMealPlansInRange(
  startDate: string,
  endDate: string,
  options: { withIngredients?: boolean } = {},
): Promise<DailyMealPlan[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('daily_meal_plans')
    .select(options.withIngredients ? PLAN_SELECT_WITH_INGREDIENTS : PLAN_SELECT)
    .gte('plan_date', startDate)
    .lte('plan_date', endDate)
    .order('plan_date', { ascending: true })
  if (error) throw error
  return (data || []).map(sortPlan)
}

export async function getDailyMealPlanByDate(date: string): Promise<DailyMealPlan | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('daily_meal_plans')
    .select(PLAN_SELECT)
    .eq('plan_date', date)
    .maybeSingle()
  if (error || !data) return null
  return sortPlan(data)
}

export async function deleteDailyMealPlanByDate(date: string): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase.from('daily_meal_plans').delete().eq('plan_date', date)
  if (error) throw error
}

/**
 * Creates (or replaces) the plan for a date. When a template is given, its
 * meals and recipes are copied so the day can be tweaked independently.
 */
export async function assignTemplateToDate(date: string, templateId: string | null): Promise<DailyMealPlan> {
  const supabase = await createClient()
  const [template, headcounts] = await Promise.all([
    templateId ? getDailyMenuTemplateById(templateId) : Promise.resolve(null),
    getMealHeadcountsForRange(date, date),
  ])
  if (templateId && !template) throw new Error('Template not found')

  const optionIds = [
    ...new Set(
      (template?.meals ?? []).flatMap(m =>
        (m.recipes ?? []).map(r => r.recipe?.vegetarian_option_id).filter((id): id is string => !!id)
      )
    ),
  ]
  const vegetarianOptions = new Map<string, { id: string; suitable_for_vegan: boolean | null }>()
  if (optionIds.length) {
    const { data: options, error: optionsError } = await supabase
      .from('recipes')
      .select('id, suitable_for_vegan')
      .in('id', optionIds)
    if (optionsError) throw optionsError
    for (const option of options || []) vegetarianOptions.set(option.id, option)
  }

  await deleteDailyMealPlanByDate(date)

  const { data: plan, error } = await supabase
    .from('daily_meal_plans')
    .insert({ plan_date: date, template_id: templateId })
    .select()
    .single()
  if (error) throw error

  const counts = headcounts[date]
  for (const mealType of MEAL_TYPES) {
    const templateMeal = template?.meals?.find(m => m.meal_type === mealType)
    const hc = counts?.[mealType] ?? emptyHeadcount()
    const { data: meal, error: mealError } = await supabase
      .from('daily_meal_plan_meals')
      .insert({
        daily_meal_plan_id: plan.id,
        meal_date: date,
        meal_type: mealType,
        headcount_eats_all: hc.eats_all,
        headcount_vegetarian: hc.vegetarian,
        headcount_vegan: hc.vegan,
        prep_day_offset: templateMeal?.prep_day_offset ?? 0,
        notes: templateMeal?.notes ?? null,
      })
      .select()
      .single()
    if (mealError) throw mealError

    const templateRecipes = templateMeal?.recipes ?? []
    const rows: {
      meal_plan_meal_id: string
      recipe_id: string
      recipe_role: string
      serving_target: string
      order_index: number
      notes: string | null
    }[] = templateRecipes.map(r => ({
      meal_plan_meal_id: meal.id,
      recipe_id: r.recipe_id,
      recipe_role: r.recipe_role,
      serving_target: r.serving_target,
      order_index: r.order_index,
      notes: r.notes,
    }))

    if (hc.vegetarian > 0) {
      const present = new Set(rows.map(r => r.recipe_id))
      let nextIndex = Math.max(-1, ...rows.map(r => r.order_index)) + 1
      templateRecipes.forEach((r, i) => {
        const optionId = r.recipe?.vegetarian_option_id
        if (!optionId || r.recipe?.suitable_for_vegetarian || present.has(optionId)) return
        present.add(optionId)
        const coversVegans = !!vegetarianOptions.get(optionId)?.suitable_for_vegan
        rows.push({
          meal_plan_meal_id: meal.id,
          recipe_id: optionId,
          recipe_role: 'vegetarian_alternative',
          serving_target: coversVegans ? 'vegetarian_and_vegan' : 'vegetarian',
          order_index: nextIndex++,
          notes: `Vegetarian option for ${r.recipe?.name ?? 'main dish'}`,
        })
        // Vegetarians now eat the option, so the original only needs cooking for everyone else.
        if (rows[i].serving_target === 'everyone' && (coversVegans || hc.vegan === 0)) {
          rows[i].serving_target = 'eats_all'
        }
      })
    }

    if (rows.length) {
      const { error: recipesError } = await supabase.from('daily_meal_plan_recipes').insert(rows)
      if (recipesError) throw recipesError
    }
  }

  return (await getDailyMealPlanByDate(date)) as DailyMealPlan
}

export async function updateDailyPlanMealHeadcounts(
  mealId: string,
  headcounts: { headcount_eats_all: number; headcount_vegetarian: number; headcount_vegan: number }
): Promise<DailyMealPlanMeal> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('daily_meal_plan_meals')
    .update({
      headcount_eats_all: headcounts.headcount_eats_all,
      headcount_vegetarian: headcounts.headcount_vegetarian,
      headcount_vegan: headcounts.headcount_vegan,
      updated_at: new Date().toISOString(),
    })
    .eq('id', mealId)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function refreshDailyPlanHeadcounts(startDate: string, endDate: string): Promise<void> {
  const supabase = await createClient()
  const [headcounts, plans] = await Promise.all([
    getMealHeadcountsForRange(startDate, endDate),
    getDailyMealPlansInRange(startDate, endDate),
  ])
  for (const plan of plans) {
    for (const meal of plan.meals || []) {
      const hc = headcounts[meal.meal_date]?.[meal.meal_type]
      if (!hc) continue
      const { error } = await supabase
        .from('daily_meal_plan_meals')
        .update({
          headcount_eats_all: hc.eats_all,
          headcount_vegetarian: hc.vegetarian,
          headcount_vegan: hc.vegan,
        })
        .eq('id', meal.id)
      if (error) throw error
    }
  }
}

export async function addRecipeToDailyPlanMeal(
  mealId: string,
  recipeId: string,
  recipeRole: string,
  servingTarget: string
): Promise<WeeklyMealPlanRecipe> {
  const supabase = await createClient()
  const order_index = await nextOrderIndex('daily_meal_plan_recipes', 'meal_plan_meal_id', mealId)
  const { data, error } = await supabase
    .from('daily_meal_plan_recipes')
    .insert({
      meal_plan_meal_id: mealId,
      recipe_id: recipeId,
      recipe_role: recipeRole,
      serving_target: servingTarget,
      order_index,
    })
    .select('*, recipe:recipes (*)')
    .single()
  if (error) throw error
  return data
}

export async function removeRecipeFromDailyPlanMeal(id: string): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase.from('daily_meal_plan_recipes').delete().eq('id', id)
  if (error) throw error
}

export async function getDailyMealPlansWithIngredientsInRange(
  startDate: string,
  endDate: string
): Promise<DailyMealPlan[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('daily_meal_plans')
    .select(`
      *,
      meals:daily_meal_plan_meals (
        *,
        recipes:daily_meal_plan_recipes (
          *,
          recipe:recipes ( *, recipe_ingredients ( *, ingredient:ingredients (*) ) )
        )
      )
    `)
    .gte('plan_date', startDate)
    .lte('plan_date', endDate)
    .order('plan_date', { ascending: true })
  if (error) throw error
  return data || []
}
