import type { NextRequest } from 'next/server'
import { apiError, apiJson, apiOptions, requireApiKey } from '@/lib/api/v1'
import { getReservationProducts } from '@/lib/db/reservations'

export const dynamic = 'force-dynamic'

export function OPTIONS() {
  return apiOptions()
}

export async function GET(request: NextRequest) {
  const authError = requireApiKey(request)
  if (authError) return authError

  try {
    const plans = (await getReservationProducts()).filter((p) => p.is_active)
    return apiJson({ count: plans.length, plans })
  } catch (error) {
    console.error('GET /api/v1/plans failed:', error)
    return apiError('INTERNAL_ERROR', 'Failed to load plans.', 500)
  }
}
