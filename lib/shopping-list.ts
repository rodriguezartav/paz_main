import {
  getShoppingRelevantIngredients,
  getActiveGuestsForDateRange,
  getMealsWithPrepDateInRange,
} from '@/lib/db/queries'
import type {
  ShoppingListCalculatedItem,
  ShoppingListResult,
  Ingredient,
  DailyMealPlanMeal,
} from '@/lib/types'
import { MEAL_TYPES } from '@/lib/types'

// Round up to a whole unit; the epsilon keeps float noise (e.g. 3.0000000001) from adding an extra unit
export function ceilUnit(n: number): number {
  return n > 0 ? Math.ceil(n - 1e-9) : 0
}

export function getMealTotalHeadcount(meal: DailyMealPlanMeal): number {
  return (meal.headcount_eats_all || 0) + (meal.headcount_vegetarian || 0) + (meal.headcount_vegan || 0)
}

export function getServingHeadcount(meal: DailyMealPlanMeal, servingTarget: string | null | undefined): number {
  const eatsAll = meal.headcount_eats_all || 0
  const vegetarian = meal.headcount_vegetarian || 0
  const vegan = meal.headcount_vegan || 0
  switch (servingTarget) {
    case 'eats_all':
      return eatsAll
    case 'vegetarian':
      return vegetarian
    case 'vegan':
      return vegan
    case 'vegetarian_and_vegan':
      return vegetarian + vegan
    default:
      return eatsAll + vegetarian + vegan
  }
}

// Prep date = meal_date - prep_day_offset
export function getPrepDate(mealDate: string, prepDayOffset: number): string {
  const [year, month, day] = mealDate.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  date.setDate(date.getDate() - prepDayOffset)
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function isPrepDateInRange(mealDate: string, prepDayOffset: number, rangeStart: string, rangeEnd: string): boolean {
  const prepDate = getPrepDate(mealDate, prepDayOffset)
  return prepDate >= rangeStart && prepDate <= rangeEnd
}

function datesBetween(startDate: string, endDate: string): string[] {
  const dates: string[] = []
  const [sy, sm, sd] = startDate.split('-').map(Number)
  const [ey, em, ed] = endDate.split('-').map(Number)
  const current = new Date(sy, sm - 1, sd)
  const end = new Date(ey, em - 1, ed)
  while (current <= end) {
    const y = current.getFullYear()
    const m = String(current.getMonth() + 1).padStart(2, '0')
    const d = String(current.getDate()).padStart(2, '0')
    dates.push(`${y}-${m}-${d}`)
    current.setDate(current.getDate() + 1)
  }
  return dates
}

/**
 * Builds the shopping list for a date range: recipe ingredients for meals whose prep date
 * falls in range (scaled by that meal's headcount), per-person items for each day, and
 * weekly items once, minus what is in stock.
 */
export async function generateShoppingList(startDate: string, endDate: string): Promise<ShoppingListResult> {
  const [allMeals, shoppingIngredients, fallbackGuestCount] = await Promise.all([
    getMealsWithPrepDateInRange(startDate, endDate),
    getShoppingRelevantIngredients(),
    getActiveGuestsForDateRange(startDate, endDate),
  ])

  const ingredientMap = new Map<string, ShoppingListCalculatedItem>()

  const ensureIngredient = (ingredient: Ingredient) => {
    if (!ingredientMap.has(ingredient.id)) {
      ingredientMap.set(ingredient.id, {
        ingredient_id: ingredient.id,
        name: ingredient.name,
        type: ingredient.type,
        measurement: ingredient.measurement,
        recipe_amount: 0,
        per_person_amount: 0,
        weekly_amount: 0,
        total_needed: 0,
        items_in_stock: ingredient.items_in_stock || 0,
        final_amount_to_buy: 0,
        source_breakdown: {
          recipes: [],
          per_person_days: [],
          weekly: 0,
        },
      })
    }
    return ingredientMap.get(ingredient.id)!
  }

  const datesInRange = datesBetween(startDate, endDate)

  const mealsByDate = new Map<string, Partial<Record<DailyMealPlanMeal['meal_type'], DailyMealPlanMeal>>>()
  const mealsForRecipes: DailyMealPlanMeal[] = []

  for (const meal of allMeals) {
    const mealDate = meal.meal_date
    if (!mealDate) continue

    const prepDayOffset = meal.prep_day_offset || 0
    if (isPrepDateInRange(mealDate, prepDayOffset, startDate, endDate)) {
      mealsForRecipes.push(meal)
    }

    // Headcount only counts meals actually served in the range
    if (mealDate >= startDate && mealDate <= endDate) {
      if (!mealsByDate.has(mealDate)) mealsByDate.set(mealDate, {})
      mealsByDate.get(mealDate)![meal.meal_type] = meal
    }
  }

  for (const meal of mealsForRecipes) {
    if (!meal.recipes) continue

    const mealDate = meal.meal_date!
    const prepDate = getPrepDate(mealDate, meal.prep_day_offset || 0)
    for (const recipeEntry of meal.recipes) {
      const recipe = recipeEntry.recipe
      if (!recipe || !recipe.recipe_ingredients) continue
      const servings = getServingHeadcount(meal, recipeEntry.serving_target)

      for (const ri of recipe.recipe_ingredients) {
        if (!ri.ingredient) continue

        const item = ensureIngredient(ri.ingredient)
        const amount = ri.amount * servings
        item.recipe_amount += amount
        item.source_breakdown.recipes.push({
          name: `${recipe.name} (served ${mealDate}, prep ${prepDate})`,
          amount,
        })
      }
    }
  }

  for (const date of datesInRange) {
    const meals = mealsByDate.get(date) || {}
    const mealTotals = MEAL_TYPES.map((type) => {
      const meal = meals[type]
      return meal ? getMealTotalHeadcount(meal) : 0
    })

    // Busiest meal of the day, or the guest count when nothing is planned
    let peopleFedThatDay = Math.max(0, ...mealTotals)
    if (peopleFedThatDay === 0) peopleFedThatDay = fallbackGuestCount

    for (const ingredient of shoppingIngredients) {
      if ((ingredient.add_to_shopping_list_per_person || 0) > 0) {
        const item = ensureIngredient(ingredient)
        const amount = (ingredient.add_to_shopping_list_per_person || 0) * peopleFedThatDay
        item.per_person_amount += amount
        item.source_breakdown.per_person_days.push({ date, people: peopleFedThatDay, amount })
      }
    }
  }

  for (const ingredient of shoppingIngredients) {
    if ((ingredient.add_to_shopping_list_per_week || 0) > 0) {
      const item = ensureIngredient(ingredient)
      item.weekly_amount = ingredient.add_to_shopping_list_per_week || 0
      item.source_breakdown.weekly = ingredient.add_to_shopping_list_per_week || 0
    }
  }

  const items: ShoppingListCalculatedItem[] = []
  for (const item of ingredientMap.values()) {
    const totalNeeded = item.recipe_amount + item.per_person_amount + item.weekly_amount
    const shortfall = Math.max(0, totalNeeded - item.items_in_stock)
    item.final_amount_to_buy = ceilUnit(shortfall)
    item.total_needed = ceilUnit(totalNeeded)
    item.recipe_amount = ceilUnit(item.recipe_amount)
    item.per_person_amount = ceilUnit(item.per_person_amount)
    item.weekly_amount = ceilUnit(item.weekly_amount)
    item.items_in_stock = ceilUnit(item.items_in_stock)
    item.source_breakdown.recipes = item.source_breakdown.recipes.map((r) => ({ ...r, amount: ceilUnit(r.amount) }))
    item.source_breakdown.per_person_days = item.source_breakdown.per_person_days.map((d) => ({
      ...d,
      amount: ceilUnit(d.amount),
    }))
    item.source_breakdown.weekly = ceilUnit(item.source_breakdown.weekly)
    if (item.final_amount_to_buy > 0) items.push(item)
  }

  items.sort((a, b) => {
    if (a.type !== b.type) return a.type.localeCompare(b.type)
    return a.name.localeCompare(b.name)
  })

  return {
    items,
    date_range: { start: startDate, end: endDate },
    generated_at: new Date().toISOString(),
  }
}
