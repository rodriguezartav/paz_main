'use server'

import { revalidatePath } from 'next/cache'
import { 
  updateIngredientStock, 
  bulkUpdateIngredientStock,
  getShoppingRelevantIngredients,
  getMealsWithPrepDateInRange
} from '@/lib/db/queries'
import type { ShoppingListResult } from '@/lib/types'
import { generateShoppingList, getPrepDate, isPrepDateInRange } from '@/lib/shopping-list'

export async function updateIngredientStockAction(
  id: string, 
  itemsInStock: number
): Promise<{ success: boolean; error?: string }> {
  try {
    await updateIngredientStock(id, itemsInStock)
    revalidatePath('/shopping-list')
    return { success: true }
  } catch (error) {
    console.error('Failed to update ingredient stock:', error)
    return { success: false, error: 'Failed to update stock' }
  }
}

export async function bulkUpdateIngredientStockAction(
  updates: { id: string; items_in_stock: number }[]
): Promise<{ success: boolean; error?: string }> {
  try {
    await bulkUpdateIngredientStock(updates)
    revalidatePath('/shopping-list')
    return { success: true }
  } catch (error) {
    console.error('Failed to bulk update ingredient stock:', error)
    return { success: false, error: 'Failed to update stock' }
  }
}

export async function fetchIngredientsForRangeAction(
  startDate: string,
  endDate: string
): Promise<{ 
  success: boolean
  ingredients?: Array<{
    id: string
    name: string
    type: string
    measurement: string
    items_in_stock: number | null
    add_to_shopping_list_per_person: number | null
    add_to_shopping_list_per_week: number | null
    sources: Array<{ type: 'recipe' | 'per_person' | 'per_week'; recipe_name?: string; recipe_amount?: number; prep_date?: string }>
    total_recipe_amount: number
  }>
  error?: string 
}> {
  try {
    // Fetch meals where prep_date falls within our shopping range
    // This includes meals from current week AND next week if their prep_day_offset puts them in range
    const meals = await getMealsWithPrepDateInRange(startDate, endDate)
    
    const shoppingIngredients = await getShoppingRelevantIngredients()
    
    // Track unique ingredients by ID, consolidating sources
    const ingredientMap = new Map<string, {
      id: string
      name: string
      type: string
      measurement: string
      items_in_stock: number | null
      add_to_shopping_list_per_person: number | null
      add_to_shopping_list_per_week: number | null
      sources: Array<{ type: 'recipe' | 'per_person' | 'per_week'; recipe_name?: string; recipe_amount?: number; prep_date?: string }>
      total_recipe_amount: number
    }>()

    // Helper to ensure ingredient exists
    const ensureIngredient = (ing: { 
      id: string; name: string; type: string; measurement: string; 
      items_in_stock: number | null; add_to_shopping_list_per_person: number | null; add_to_shopping_list_per_week: number | null 
    }) => {
      if (!ingredientMap.has(ing.id)) {
        ingredientMap.set(ing.id, {
          id: ing.id,
          name: ing.name,
          type: ing.type,
          measurement: ing.measurement,
          items_in_stock: ing.items_in_stock,
          add_to_shopping_list_per_person: ing.add_to_shopping_list_per_person,
          add_to_shopping_list_per_week: ing.add_to_shopping_list_per_week,
          sources: [],
          total_recipe_amount: 0
        })
      }
      return ingredientMap.get(ing.id)!
    }

    // Process meals where prep_date (meal_date - prep_day_offset) falls in range
    for (const meal of meals) {
      const mealDate = meal.meal_date
      if (!mealDate) continue
      
      const prepDayOffset = meal.prep_day_offset || 0
      
      // Check if prep_date falls within our shopping range
      if (!isPrepDateInRange(mealDate, prepDayOffset, startDate, endDate)) {
        continue
      }
      
      if (!meal.recipes) continue
      
      const prepDate = getPrepDate(mealDate, prepDayOffset)
      
      for (const recipeEntry of meal.recipes) {
        const recipe = recipeEntry.recipe
        if (!recipe || !recipe.recipe_ingredients) continue

        for (const ri of recipe.recipe_ingredients) {
          if (!ri.ingredient) continue
          const ing = ri.ingredient
          
          const item = ensureIngredient(ing)
          item.sources.push({
            type: 'recipe',
            recipe_name: recipe.name,
            recipe_amount: ri.amount,
            prep_date: prepDate
          })
          item.total_recipe_amount += ri.amount
        }
      }
    }

    // Add per-person ingredients
    for (const ing of shoppingIngredients) {
      if ((ing.add_to_shopping_list_per_person || 0) > 0) {
        const item = ensureIngredient(ing)
        // Only add per_person source if not already present
        if (!item.sources.some(s => s.type === 'per_person')) {
          item.sources.push({ type: 'per_person' })
        }
      }
    }

    // Add per-week ingredients
    for (const ing of shoppingIngredients) {
      if ((ing.add_to_shopping_list_per_week || 0) > 0) {
        const item = ensureIngredient(ing)
        // Only add per_week source if not already present
        if (!item.sources.some(s => s.type === 'per_week')) {
          item.sources.push({ type: 'per_week' })
        }
      }
    }

    const ingredients = Array.from(ingredientMap.values())
    // Sort by type, then name
    ingredients.sort((a, b) => {
      if (a.type !== b.type) return a.type.localeCompare(b.type)
      return a.name.localeCompare(b.name)
    })

    return { success: true, ingredients }
  } catch (error) {
    console.error('Failed to fetch ingredients for range:', error)
    return { success: false, error: 'Failed to fetch ingredients' }
  }
}

export async function generateShoppingListAction(
  startDate: string,
  endDate: string
): Promise<{ success: boolean; result?: ShoppingListResult; error?: string }> {
  try {
    return { success: true, result: await generateShoppingList(startDate, endDate) }
  } catch (error) {
    console.error('Failed to generate shopping list:', error)
    return { success: false, error: 'Failed to generate shopping list' }
  }
}
