import type { NextRequest } from 'next/server'
import { apiError, apiJson, apiOptions } from '@/lib/api/v1'
import { getReservationProducts } from '@/lib/db/reservations'

export const dynamic = 'force-dynamic'

const CATEGORIES = ['meal_plan', 'activity_plan'] as const

export function OPTIONS() {
  return apiOptions()
}

/** Public: lists active meal and activity plans with their default prices. */
export async function GET(request: NextRequest) {
  const category = request.nextUrl.searchParams.get('category')
  if (category && !CATEGORIES.includes(category as (typeof CATEGORIES)[number])) {
    return apiError('INVALID_INPUT', 'category must be meal_plan or activity_plan.', 400)
  }

  try {
    const plans = (await getReservationProducts())
      .filter((p) => p.is_active && (!category || p.category === category))
      .map((p) => ({
        id: p.id,
        category: p.category,
        code: p.code,
        name: p.name,
        english_name: p.english_name,
        description: p.description,
        default_price: p.default_price,
        price_unit: p.price_unit,
        currency: 'USD',
      }))

    return apiJson({
      count: plans.length,
      meal_plans: plans.filter((p) => p.category === 'meal_plan'),
      activity_plans: plans.filter((p) => p.category === 'activity_plan'),
      plans,
    })
  } catch (error) {
    console.error('GET /api/v1/plans failed:', error)
    return apiError('INTERNAL_ERROR', 'Failed to load plans.', 500)
  }
}
