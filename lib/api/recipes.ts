import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import type { Ingredient, Measurement, Recipe } from '@/lib/types'

export const MEAL_TYPE_VALUES = ['breakfast', 'brunch', 'dinner'] as const
export const RECIPE_TYPE_VALUES = ['main', 'side', 'salad', 'sauce', 'soup', 'dessert'] as const
export const MEASUREMENT_VALUES = ['g', 'ml', 'unit', 'tbsp'] as const
export const INGREDIENT_TYPE_VALUES = [
  'staple',
  'protein',
  'vegetable',
  'fruit',
  'condiment',
  'dairy',
  'cleaning',
  'roots',
  'other',
] as const

const RECIPE_SELECT = `*, recipe_ingredients ( *, ingredient:ingredients (*) )`

const amountSchema = z
  .number()
  .positive('amount must be greater than 0')
  .max(100000)
  .transform((n) => Math.round(n * 100) / 100)

const recipeIngredientInput = z
  .object({
    ingredient_id: z.string().uuid().optional(),
    ingredient_name: z.string().trim().min(1).max(200).optional(),
    amount: amountSchema,
    measurement: z.enum(MEASUREMENT_VALUES).optional(),
  })
  .refine((v) => v.ingredient_id || v.ingredient_name, {
    message: 'Each ingredient needs ingredient_id or ingredient_name.',
  })

const recipeFields = {
  name: z.string().trim().min(1).max(200),
  english_name: z.string().trim().max(200).nullable().optional(),
  description: z.string().trim().max(5000).nullable().optional(),
  notes: z.string().trim().max(5000).nullable().optional(),
  meal_type: z.enum(MEAL_TYPE_VALUES),
  type: z.enum(RECIPE_TYPE_VALUES).nullable(),
  suitable_for_vegetarian: z.boolean(),
  suitable_for_vegan: z.boolean(),
  is_breakfast: z.boolean(),
  vegetarian_option_id: z.string().uuid().nullable(),
}

export const createRecipeSchema = z.object({
  name: recipeFields.name,
  english_name: recipeFields.english_name,
  description: recipeFields.description,
  notes: recipeFields.notes,
  meal_type: recipeFields.meal_type.default('dinner'),
  type: recipeFields.type.default('main'),
  suitable_for_vegetarian: recipeFields.suitable_for_vegetarian.default(false),
  suitable_for_vegan: recipeFields.suitable_for_vegan.default(false),
  is_breakfast: recipeFields.is_breakfast.optional(),
  vegetarian_option_id: recipeFields.vegetarian_option_id.optional(),
  ingredients: z.array(recipeIngredientInput).max(100).default([]),
})

export const updateRecipeSchema = z
  .object({
    name: recipeFields.name.optional(),
    english_name: recipeFields.english_name,
    description: recipeFields.description,
    notes: recipeFields.notes,
    meal_type: recipeFields.meal_type.optional(),
    type: recipeFields.type.optional(),
    suitable_for_vegetarian: recipeFields.suitable_for_vegetarian.optional(),
    suitable_for_vegan: recipeFields.suitable_for_vegan.optional(),
    is_breakfast: recipeFields.is_breakfast.optional(),
    vegetarian_option_id: recipeFields.vegetarian_option_id.optional(),
    ingredients: z.array(recipeIngredientInput).max(100).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'Send at least one field to update.' })

export const createIngredientSchema = z.object({
  name: z.string().trim().min(1).max(200),
  type: z.enum(INGREDIENT_TYPE_VALUES).default('other'),
  measurement: z.enum(MEASUREMENT_VALUES),
  add_to_shopping_list_per_person: z.number().min(0).nullable().optional(),
  add_to_shopping_list_per_week: z.number().min(0).nullable().optional(),
})

type RecipeIngredientInput = z.infer<typeof recipeIngredientInput>

export function serializeIngredient(i: Ingredient) {
  return {
    id: i.id,
    name: i.name,
    type: i.type,
    measurement: i.measurement,
    add_to_shopping_list_per_person: i.add_to_shopping_list_per_person,
    add_to_shopping_list_per_week: i.add_to_shopping_list_per_week,
  }
}

export function serializeRecipe(r: Recipe) {
  return {
    id: r.id,
    name: r.name,
    english_name: r.english_name,
    description: r.description,
    notes: r.notes,
    meal_type: r.meal_type,
    type: r.type,
    suitable_for_vegetarian: !!r.suitable_for_vegetarian,
    suitable_for_vegan: !!r.suitable_for_vegan,
    is_breakfast: !!r.is_breakfast,
    vegetarian_option_id: r.vegetarian_option_id ?? null,
    ingredients: (r.recipe_ingredients || [])
      .map((ri) => ({
        ingredient_id: ri.ingredient_id,
        name: ri.ingredient?.name ?? null,
        ingredient_type: ri.ingredient?.type ?? null,
        amount: Number(ri.amount),
        measurement: ri.measurement,
      }))
      .sort((a, b) => (a.name || '').localeCompare(b.name || '')),
    created_at: r.created_at,
    updated_at: r.updated_at,
  }
}

export type ResolveResult =
  | { ok: true; rows: { ingredient_id: string; amount: number; measurement: Measurement }[] }
  | { ok: false; unknown: string[] }

/**
 * Maps API ingredient lines (by id or case-insensitive name) to recipe_ingredients rows.
 * Measurement defaults to the ingredient's own measurement. Duplicate ingredients are summed.
 */
export async function resolveIngredients(lines: RecipeIngredientInput[]): Promise<ResolveResult> {
  if (lines.length === 0) return { ok: true, rows: [] }

  const supabase = await createClient()
  const { data, error } = await supabase.from('ingredients').select('*')
  if (error) throw error

  const all = (data || []) as Ingredient[]
  const byId = new Map(all.map((i) => [i.id, i]))
  const byName = new Map(all.map((i) => [i.name.trim().toLowerCase(), i]))

  const unknown: string[] = []
  const merged = new Map<string, { ingredient_id: string; amount: number; measurement: Measurement }>()

  for (const line of lines) {
    const ing = line.ingredient_id
      ? byId.get(line.ingredient_id)
      : byName.get(line.ingredient_name!.trim().toLowerCase())

    if (!ing) {
      unknown.push(line.ingredient_id ?? line.ingredient_name!)
      continue
    }

    const measurement = line.measurement ?? ing.measurement
    const key = `${ing.id}:${measurement}`
    const existing = merged.get(key)
    if (existing) {
      existing.amount = Math.round((existing.amount + line.amount) * 100) / 100
    } else {
      merged.set(key, { ingredient_id: ing.id, amount: line.amount, measurement })
    }
  }

  if (unknown.length > 0) return { ok: false, unknown }
  return { ok: true, rows: [...merged.values()] }
}

export async function fetchRecipe(id: string): Promise<Recipe | null> {
  const supabase = await createClient()
  const { data, error } = await supabase.from('recipes').select(RECIPE_SELECT).eq('id', id).maybeSingle()
  if (error) throw error
  return data as Recipe | null
}

export async function listRecipes(filters: {
  q?: string | null
  meal_type?: string | null
  type?: string | null
  vegetarian?: boolean
  vegan?: boolean
}): Promise<Recipe[]> {
  const supabase = await createClient()
  let query = supabase.from('recipes').select(RECIPE_SELECT).order('name', { ascending: true }).limit(500)

  if (filters.q) {
    const term = filters.q.replace(/[%,()]/g, ' ').trim()
    if (term) query = query.or(`name.ilike.%${term}%,english_name.ilike.%${term}%`)
  }
  if (filters.meal_type) query = query.eq('meal_type', filters.meal_type)
  if (filters.type) query = query.eq('type', filters.type)
  if (filters.vegetarian) query = query.eq('suitable_for_vegetarian', true)
  if (filters.vegan) query = query.eq('suitable_for_vegan', true)

  const { data, error } = await query
  if (error) throw error
  return (data || []) as Recipe[]
}

export async function findRecipeByName(name: string, excludeId?: string) {
  const supabase = await createClient()
  let query = supabase.from('recipes').select('id, name').ilike('name', name.replace(/[%_]/g, '\\$&'))
  if (excludeId) query = query.neq('id', excludeId)
  const { data, error } = await query.limit(1)
  if (error) throw error
  return data?.[0] ?? null
}

export async function replaceRecipeIngredients(
  recipeId: string,
  rows: { ingredient_id: string; amount: number; measurement: Measurement }[],
) {
  const supabase = await createClient()
  const { error: delError } = await supabase.from('recipe_ingredients').delete().eq('recipe_id', recipeId)
  if (delError) throw delError
  if (rows.length === 0) return
  const { error } = await supabase
    .from('recipe_ingredients')
    .insert(rows.map((r) => ({ ...r, recipe_id: recipeId })))
  if (error) throw error
}

export function revalidateRecipePages(id?: string) {
  revalidatePath('/recipes')
  if (id) revalidatePath(`/recipes/${id}/manage`)
  revalidatePath('/meal-planner', 'layout')
  revalidatePath('/shopping-list')
}
