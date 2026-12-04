import type { NextRequest } from 'next/server'
import { apiError, apiJson, apiOptions, requireApiKey } from '@/lib/api/v1'
import { getRoomReservationById } from '@/lib/db/reservations'
import { addPlanSchema, addPlanToReservation } from '@/lib/reservations/room-reservation'

export const dynamic = 'force-dynamic'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function OPTIONS() {
  return apiOptions()
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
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

  const parsed = addPlanSchema.safeParse(json)
  if (!parsed.success) return apiError('INVALID_INPUT', 'Invalid plan payload.', 400, parsed.error.flatten())

  try {
    const result = await addPlanToReservation(id, parsed.data)
    if (!result.ok) return apiError(result.code, result.error, result.status)
    const reservation = await getRoomReservationById(id)
    return apiJson({ reservation }, 201)
  } catch (error) {
    console.error('POST /api/v1/room-reservations/[id]/items failed:', error)
    return apiError('INTERNAL_ERROR', 'Failed to add plan.', 500)
  }
}
