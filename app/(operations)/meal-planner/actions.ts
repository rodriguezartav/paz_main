'use server'

import { revalidatePath } from 'next/cache'
import {
  createDailyMenuTemplate,
  updateDailyMenuTemplate,
  deleteDailyMenuTemplate,
  duplicateDailyMenuTemplate,
  updateDailyTemplateMeal,
  addRecipeToDailyTemplateMeal,
  removeRecipeFromDailyTemplateMeal,
} from '@/lib/db/daily-meals'

function revalidate(id?: string) {
  revalidatePath('/meal-planner')
  revalidatePath('/meal-calendar')
  if (id) revalidatePath(`/meal-planner/${id}`)
}

export async function createTemplateAction(name: string, description: string | null) {
  const trimmed = name.trim()
  if (!trimmed) return { success: false as const, error: 'Name is required' }
  try {
    const template = await createDailyMenuTemplate({ name: trimmed, description: description?.trim() || null })
    revalidate()
    return { success: true as const, template }
  } catch (error) {
    console.error('Failed to create template:', error)
    return { success: false as const, error: 'Failed to create plan' }
  }
}

export async function updateTemplateAction(
  id: string,
  updates: { name?: string; description?: string | null; active?: boolean }
) {
  try {
    const template = await updateDailyMenuTemplate(id, updates)
    revalidate(id)
    return { success: true as const, template }
  } catch (error) {
    console.error('Failed to update template:', error)
    return { success: false as const, error: 'Failed to update plan' }
  }
}

export async function deleteTemplateAction(id: string) {
  try {
    await deleteDailyMenuTemplate(id)
    revalidate()
    return { success: true as const }
  } catch (error) {
    console.error('Failed to delete template:', error)
    return { success: false as const, error: 'Failed to delete plan' }
  }
}

export async function duplicateTemplateAction(id: string, newName: string) {
  try {
    const template = await duplicateDailyMenuTemplate(id, newName.trim() || 'Copy')
    revalidate()
    return { success: true as const, template }
  } catch (error) {
    console.error('Failed to duplicate template:', error)
    return { success: false as const, error: 'Failed to duplicate plan' }
  }
}

export async function updateMealAction(id: string, updates: { prep_day_offset?: number; notes?: string | null }) {
  try {
    const meal = await updateDailyTemplateMeal(id, updates)
    revalidate()
    return { success: true as const, meal }
  } catch (error) {
    console.error('Failed to update meal:', error)
    return { success: false as const, error: 'Failed to update meal' }
  }
}

export async function addRecipeToMealAction(
  templateMealId: string,
  recipeId: string,
  recipeRole: string,
  servingTarget: string
) {
  try {
    const recipe = await addRecipeToDailyTemplateMeal(templateMealId, recipeId, recipeRole, servingTarget)
    revalidate()
    return { success: true as const, recipe }
  } catch (error) {
    console.error('Failed to add recipe:', error)
    return { success: false as const, error: 'Failed to add recipe' }
  }
}

export async function removeRecipeFromMealAction(id: string) {
  try {
    await removeRecipeFromDailyTemplateMeal(id)
    revalidate()
    return { success: true as const }
  } catch (error) {
    console.error('Failed to remove recipe:', error)
    return { success: false as const, error: 'Failed to remove recipe' }
  }
}
