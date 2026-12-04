import type { NextRequest } from 'next/server'
import { apiError, apiJson, apiOptions, requireApiKey } from '@/lib/api/v1'
import { createClient } from '@/lib/supabase/server'
import { syncTemplateNamesForRecipe } from '@/lib/db/daily-meals'
import {
  fetchRecipe,
  findRecipeByName,
  replaceRecipeIngredients,
  resolveIngredients,
  revalidateRecipePages,
  serializeRecipe,
  updateRecipeSchema,
} from '@/lib/api/recipes'

export const dynamic = 'force-dynamic'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Context = { params: Promise<{ id: string }> }

export function OPTIONS() {
  return apiOptions()
}

export async function GET(request: NextRequest, { params }: Context) {
  const authError = requireApiKey(request)
  if (authError) return authError

  const { id } = await params
  if (!UUID_RE.test(id)) return apiError('INVALID_INPUT', 'id must be a UUID.', 400)

  try {
    const recipe = await fetchRecipe(id)
    if (!recipe) return apiError('NOT_FOUND', 'Recipe not found.', 404)
    return apiJson({ recipe: serializeRecipe(recipe) })
  } catch (error) {
    console.error('GET /api/v1/recipes/[id] failed:', error)
    return apiError('INTERNAL_ERROR', 'Failed to load recipe.', 500)
  }
}

export async function PATCH(request: NextRequest, { params }: Context) {
  const authError = requireApiKey(request)
  if (authError) return authError

  const { id } = await params
  if (!UUID_RE.test(id)) return apiError('INVALID_INPUT', 'id must be a UUID.', 400)

  let json: unknown
  try {
    json = await request.json()
  } catch {
    return apiError('INVALID_INPUT', 'Request body must be valid JSON.', 400)
  }

  const parsed = updateRecipeSchema.safeParse(json)
  if (!parsed.success) {
    return apiError('INVALID_INPUT', 'Invalid recipe payload.', 400, parsed.error.flatten())
  }

  const { ingredients, ...fields } = parsed.data

  try {
    const existing = await fetchRecipe(id)
    if (!existing) return apiError('NOT_FOUND', 'Recipe not found.', 404)

    if (fields.name) {
      const duplicate = await findRecipeByName(fields.name, id)
      if (duplicate) {
        return apiError('CONFLICT', `A recipe named "${duplicate.name}" already exists.`, 409, { id: duplicate.id })
      }
    }

    let rows: Awaited<ReturnType<typeof resolveIngredients>> | null = null
    if (ingredients) {
      rows = await resolveIngredients(ingredients)
      if (!rows.ok) {
        return apiError(
          'UNKNOWN_INGREDIENT',
          'Some ingredients do not exist. Create them with POST /ingredients or use an existing name.',
          422,
          { unknown: rows.unknown },
        )
      }
    }

    if (Object.keys(fields).length > 0) {
      const supabase = await createClient()
      const { error } = await supabase
        .from('recipes')
        .update({ ...fields, updated_at: new Date().toISOString() })
        .eq('id', id)
      if (error) throw error
    }

    if (rows?.ok) await replaceRecipeIngredients(id, rows.rows)

    await syncTemplateNamesForRecipe(id)
    revalidateRecipePages(id)
    const recipe = await fetchRecipe(id)
    return apiJson({ recipe: recipe ? serializeRecipe(recipe) : { id } })
  } catch (error) {
    console.error('PATCH /api/v1/recipes/[id] failed:', error)
    return apiError('INTERNAL_ERROR', 'Failed to update recipe.', 500)
  }
}
