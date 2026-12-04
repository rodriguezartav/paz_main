'use server'

import { revalidatePath } from 'next/cache'
import {
  assignTemplateToDate,
  deleteDailyMealPlanByDate,
  refreshDailyPlanHeadcounts,
  updateDailyPlanMealHeadcounts,
  addRecipeToDailyPlanMeal,
  removeRecipeFromDailyPlanMeal,
} from '@/lib/db/daily-meals'
import { isValidDateString } from '@/lib/meal-dates'

const MAX_DATES = 62

function revalidate(dates: string[] = []) {
  revalidatePath('/meal-calendar')
  revalidatePath('/dashboard')
  revalidatePath('/shopping-list')
  for (const d of dates) revalidatePath(`/meal-calendar/${d}`)
}

function cleanDates(dates: string[]): string[] | null {
  if (!Array.isArray(dates) || dates.length === 0 || dates.length > MAX_DATES) return null
  const unique = [...new Set(dates)]
  return unique.every(isValidDateString) ? unique.sort() : null
}

export async function assignTemplateAction(dates: string[], templateId: string | null) {
  const valid = cleanDates(dates)
  if (!valid) return { success: false as const, error: 'Invalid dates' }
  try {
    for (const date of valid) await assignTemplateToDate(date, templateId)
    revalidate(valid)
    return { success: true as const }
  } catch (error) {
    console.error('Failed to assign plan:', error)
    return { success: false as const, error: 'Failed to assign plan' }
  }
}

export async function clearDaysAction(dates: string[]) {
  const valid = cleanDates(dates)
  if (!valid) return { success: false as const, error: 'Invalid dates' }
  try {
    for (const date of valid) await deleteDailyMealPlanByDate(date)
    revalidate(valid)
    return { success: true as const }
  } catch (error) {
    console.error('Failed to clear days:', error)
    return { success: false as const, error: 'Failed to clear days' }
  }
}

export async function refreshHeadcountsAction(startDate: string, endDate: string) {
  if (!isValidDateString(startDate) || !isValidDateString(endDate) || startDate > endDate) {
    return { success: false as const, error: 'Invalid range' }
  }
  try {
    await refreshDailyPlanHeadcounts(startDate, endDate)
    revalidate()
    return { success: true as const }
  } catch (error) {
    console.error('Failed to refresh headcounts:', error)
    return { success: false as const, error: 'Failed to refresh headcounts' }
  }
}

export async function updateHeadcountsAction(
  mealId: string,
  date: string,
  counts: { headcount_eats_all: number; headcount_vegetarian: number; headcount_vegan: number }
) {
  const values = [counts.headcount_eats_all, counts.headcount_vegetarian, counts.headcount_vegan]
  if (values.some(v => !Number.isInteger(v) || v < 0 || v > 500)) {
    return { success: false as const, error: 'Headcounts must be whole numbers between 0 and 500' }
  }
  try {
    const meal = await updateDailyPlanMealHeadcounts(mealId, counts)
    revalidate(isValidDateString(date) ? [date] : [])
    return { success: true as const, meal }
  } catch (error) {
    console.error('Failed to update headcounts:', error)
    return { success: false as const, error: 'Failed to update headcounts' }
  }
}

export async function addRecipeToDayMealAction(
  mealId: string,
  date: string,
  recipeId: string,
  recipeRole: string,
  servingTarget: string
) {
  try {
    const recipe = await addRecipeToDailyPlanMeal(mealId, recipeId, recipeRole, servingTarget)
    revalidate(isValidDateString(date) ? [date] : [])
    return { success: true as const, recipe }
  } catch (error) {
    console.error('Failed to add recipe:', error)
    return { success: false as const, error: 'Failed to add recipe' }
  }
}

export async function removeRecipeFromDayMealAction(id: string, date: string) {
  try {
    await removeRecipeFromDailyPlanMeal(id)
    revalidate(isValidDateString(date) ? [date] : [])
    return { success: true as const }
  } catch (error) {
    console.error('Failed to remove recipe:', error)
    return { success: false as const, error: 'Failed to remove recipe' }
  }
}
