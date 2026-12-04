import type { NextRequest } from 'next/server'
import { revalidatePath } from 'next/cache'
import { apiError, apiJson, apiOptions, requireApiKey } from '@/lib/api/v1'
import { createClient } from '@/lib/supabase/server'
import { INGREDIENT_TYPE_VALUES, createIngredientSchema, serializeIngredient } from '@/lib/api/recipes'
import type { Ingredient } from '@/lib/types'

export const dynamic = 'force-dynamic'

export function OPTIONS() {
  return apiOptions()
}

export async function GET(request: NextRequest) {
  const authError = requireApiKey(request)
  if (authError) return authError

  const params = request.nextUrl.searchParams
  const q = params.get('q')?.replace(/[%,()]/g, ' ').trim()
  const type = params.get('type')

  if (type && !(INGREDIENT_TYPE_VALUES as readonly string[]).includes(type)) {
    return apiError('INVALID_INPUT', `type must be one of: ${INGREDIENT_TYPE_VALUES.join(', ')}.`, 400)
  }

  try {
    const supabase = await createClient()
    let query = supabase.from('ingredients').select('*').order('name', { ascending: true }).limit(1000)
    if (q) query = query.ilike('name', `%${q}%`)
    if (type) query = query.eq('type', type)

    const { data, error } = await query
    if (error) throw error

    const ingredients = ((data || []) as Ingredient[]).map(serializeIngredient)
    return apiJson({ count: ingredients.length, ingredients })
  } catch (error) {
    console.error('GET /api/v1/ingredients failed:', error)
    return apiError('INTERNAL_ERROR', 'Failed to load ingredients.', 500)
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

  const parsed = createIngredientSchema.safeParse(json)
  if (!parsed.success) {
    return apiError('INVALID_INPUT', 'Invalid ingredient payload.', 400, parsed.error.flatten())
  }

  try {
    const supabase = await createClient()
    const { data: existing, error: findError } = await supabase
      .from('ingredients')
      .select('*')
      .ilike('name', parsed.data.name.replace(/[%_]/g, '\\$&'))
      .limit(1)
    if (findError) throw findError
    if (existing?.[0]) {
      return apiError('CONFLICT', `An ingredient named "${existing[0].name}" already exists.`, 409, {
        ingredient: serializeIngredient(existing[0] as Ingredient),
      })
    }

    const { data, error } = await supabase.from('ingredients').insert(parsed.data).select('*').single()
    if (error) throw error

    revalidatePath('/ingredients')
    return apiJson({ ingredient: serializeIngredient(data as Ingredient) }, 201)
  } catch (error) {
    console.error('POST /api/v1/ingredients failed:', error)
    return apiError('INTERNAL_ERROR', 'Failed to create ingredient.', 500)
  }
}
