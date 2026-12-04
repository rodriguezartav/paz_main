import type { NextRequest } from 'next/server'
import { apiError, apiJson, apiOptions, requireApiKey } from '@/lib/api/v1'
import { createClient } from '@/lib/supabase/server'
import {
  MEAL_TYPE_VALUES,
  RECIPE_TYPE_VALUES,
  createRecipeSchema,
  fetchRecipe,
  findRecipeByName,
  listRecipes,
  replaceRecipeIngredients,
  resolveIngredients,
  revalidateRecipePages,
  serializeRecipe,
} from '@/lib/api/recipes'

export const dynamic = 'force-dynamic'

export function OPTIONS() {
  return apiOptions()
}

export async function GET(request: NextRequest) {
  const authError = requireApiKey(request)
  if (authError) return authError

  const params = request.nextUrl.searchParams
  const mealType = params.get('meal_type')
  const type = params.get('type')

  if (mealType && !(MEAL_TYPE_VALUES as readonly string[]).includes(mealType)) {
    return apiError('INVALID_INPUT', `meal_type must be one of: ${MEAL_TYPE_VALUES.join(', ')}.`, 400)
  }
  if (type && !(RECIPE_TYPE_VALUES as readonly string[]).includes(type)) {
    return apiError('INVALID_INPUT', `type must be one of: ${RECIPE_TYPE_VALUES.join(', ')}.`, 400)
  }

  try {
    const recipes = await listRecipes({
      q: params.get('q'),
      meal_type: mealType,
      type,
      vegetarian: params.get('vegetarian') === 'true',
      vegan: params.get('vegan') === 'true',
    })
    return apiJson({ count: recipes.length, recipes: recipes.map(serializeRecipe) })
  } catch (error) {
    console.error('GET /api/v1/recipes failed:', error)
    return apiError('INTERNAL_ERROR', 'Failed to load recipes.', 500)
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

  const parsed = createRecipeSchema.safeParse(json)
  if (!parsed.success) {
    return apiError('INVALID_INPUT', 'Invalid recipe payload.', 400, parsed.error.flatten())
  }

  const { ingredients, ...fields } = parsed.data

  try {
    const duplicate = await findRecipeByName(fields.name)
    if (duplicate) {
      return apiError('CONFLICT', `A recipe named "${duplicate.name}" already exists.`, 409, { id: duplicate.id })
    }

    const resolved = await resolveIngredients(ingredients)
    if (!resolved.ok) {
      return apiError(
        'UNKNOWN_INGREDIENT',
        'Some ingredients do not exist. Create them with POST /ingredients or use an existing name.',
        422,
        { unknown: resolved.unknown },
      )
    }

    const supabase = await createClient()
    const { data: created, error } = await supabase
      .from('recipes')
      .insert({ ...fields, is_breakfast: fields.is_breakfast ?? fields.meal_type === 'breakfast' })
      .select('id')
      .single()
    if (error) throw error

    try {
      await replaceRecipeIngredients(created.id, resolved.rows)
    } catch (ingError) {
      await supabase.from('recipes').delete().eq('id', created.id)
      throw ingError
    }

    revalidateRecipePages(created.id)
    const recipe = await fetchRecipe(created.id)
    return apiJson({ recipe: recipe ? serializeRecipe(recipe) : { id: created.id } }, 201)
  } catch (error) {
    console.error('POST /api/v1/recipes failed:', error)
    return apiError('INTERNAL_ERROR', 'Failed to create recipe.', 500)
  }
}
