import type { NextRequest } from 'next/server'
import { apiError, apiJson, apiOptions, isValidDate, requireApiKey, todayInCostaRica } from '@/lib/api/v1'
import { MAX_CALENDAR_DAYS } from '@/lib/api/meals'
import { addDays, eachDateInRange } from '@/lib/meal-dates'
import { generateShoppingList } from '@/lib/shopping-list'

export const dynamic = 'force-dynamic'

const round = (n: number) => Math.round(n * 100) / 100

export function OPTIONS() {
  return apiOptions()
}

export async function GET(request: NextRequest) {
  const authError = requireApiKey(request)
  if (authError) return authError

  const params = request.nextUrl.searchParams
  const start = params.get('start') || todayInCostaRica()
  const end = params.get('end') || addDays(start, 6)
  const includeBreakdown = params.get('breakdown') === 'true'

  if (!isValidDate(start) || !isValidDate(end)) {
    return apiError('INVALID_INPUT', 'start and end must be dates in YYYY-MM-DD format.', 400)
  }
  if (end < start) return apiError('INVALID_INPUT', 'end must be on or after start.', 400)
  if (eachDateInRange(start, end).length > MAX_CALENDAR_DAYS) {
    return apiError('INVALID_INPUT', `A range can cover at most ${MAX_CALENDAR_DAYS} days.`, 400)
  }

  try {
    const result = await generateShoppingList(start, end)
    const items = result.items.map((item) => ({
      ingredient_id: item.ingredient_id,
      name: item.name,
      type: item.type,
      measurement: item.measurement,
      recipe_amount: round(item.recipe_amount),
      per_person_amount: round(item.per_person_amount),
      weekly_amount: round(item.weekly_amount),
      total_needed: round(item.total_needed),
      in_stock: round(item.items_in_stock),
      to_buy: round(item.final_amount_to_buy),
      ...(includeBreakdown
        ? {
            breakdown: {
              recipes: item.source_breakdown.recipes.map((r) => ({ ...r, amount: round(r.amount) })),
              per_person_days: item.source_breakdown.per_person_days.map((d) => ({ ...d, amount: round(d.amount) })),
              weekly: round(item.source_breakdown.weekly),
            },
          }
        : {}),
    }))

    return apiJson({
      start,
      end,
      generated_at: result.generated_at,
      item_count: items.length,
      items,
    })
  } catch (error) {
    console.error('GET /api/v1/shopping-list failed:', error)
    return apiError('INTERNAL_ERROR', 'Failed to generate shopping list.', 500)
  }
}
