'use server'

import { revalidatePath } from 'next/cache'
import { createRecipe, updateRecipe, deleteRecipe } from '@/lib/db/queries'
import { syncTemplateNamesForRecipe, getTemplateIdsForRecipe, syncTemplateNames } from '@/lib/db/daily-meals'
import type { Recipe } from '@/lib/types'

export async function createRecipeAction(
  data: Omit<Recipe, 'id' | 'created_at' | 'updated_at' | 'recipe_ingredients'>,
  ingredients: { ingredient_id: string; amount: number; measurement: string }[]
) {
  return createRecipe(data, ingredients)
}

export async function updateRecipeAction(
  id: string,
  data: Partial<Omit<Recipe, 'id' | 'created_at' | 'updated_at' | 'recipe_ingredients'>>,
  ingredients?: { ingredient_id: string; amount: number; measurement: string }[]
) {
  const recipe = await updateRecipe(id, data, ingredients)
  await cascadeRecipeChange(id)
  return recipe
}

export async function setRecipeTypeAction(id: string, type: 'main' | 'side') {
  if (type !== 'main' && type !== 'side') throw new Error('Invalid recipe type')
  const recipe = await updateRecipe(id, { type })
  await cascadeRecipeChange(id)
  return recipe
}

async function cascadeRecipeChange(id: string) {
  await syncTemplateNamesForRecipe(id)
  revalidatePath('/recipes')
  revalidatePath(`/recipes/${id}/manage`)
  revalidatePath('/meal-planner', 'layout')
  revalidatePath('/shopping-list')
}

export async function deleteRecipeAction(id: string) {
  const affectedTemplateIds = await getTemplateIdsForRecipe(id)
  await deleteRecipe(id)
  await syncTemplateNames(affectedTemplateIds)
  revalidatePath('/recipes')
  revalidatePath('/meal-planner', 'layout')
  revalidatePath('/shopping-list')
}
