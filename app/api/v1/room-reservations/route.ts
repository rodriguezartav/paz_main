import type { NextRequest } from 'next/server'
import { apiError, apiJson, apiOptions, isValidDate, requireApiKey } from '@/lib/api/v1'
import { listRoomReservations } from '@/lib/db/reservations'
import { handleCreateRoomReservation } from '@/lib/api/room-reservations'

export const dynamic = 'force-dynamic'

const STATUSES = ['confirmed', 'cancelled']

export function OPTIONS() {
  return apiOptions()
}

export async function GET(request: NextRequest) {
  const authError = requireApiKey(request)
  if (authError) return authError

  const params = request.nextUrl.searchParams
  const from = params.get('from') ?? undefined
  const to = params.get('to') ?? undefined
  const status = params.get('status') ?? undefined

  if ((from && !isValidDate(from)) || (to && !isValidDate(to))) {
    return apiError('INVALID_INPUT', 'from and to must be YYYY-MM-DD.', 400)
  }
  if (status && !STATUSES.includes(status)) {
    return apiError('INVALID_INPUT', `status must be one of: ${STATUSES.join(', ')}.`, 400)
  }

  try {
    const reservations = await listRoomReservations({ from, to, status })
    return apiJson({ count: reservations.length, reservations })
  } catch (error) {
    console.error('GET /api/v1/room-reservations failed:', error)
    return apiError('INTERNAL_ERROR', 'Failed to load room reservations.', 500)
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
  return handleCreateRoomReservation(json)
}
