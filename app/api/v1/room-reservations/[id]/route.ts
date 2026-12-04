import type { NextRequest } from 'next/server'
import { apiError, apiJson, apiOptions, requireApiKey } from '@/lib/api/v1'
import { getRoomReservationById } from '@/lib/db/reservations'

export const dynamic = 'force-dynamic'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function OPTIONS() {
  return apiOptions()
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authError = requireApiKey(request)
  if (authError) return authError

  const { id } = await params
  if (!UUID_RE.test(id)) return apiError('INVALID_INPUT', 'id must be a UUID.', 400)

  try {
    const reservation = await getRoomReservationById(id)
    if (!reservation) return apiError('NOT_FOUND', 'Room reservation not found.', 404)
    return apiJson({ reservation })
  } catch (error) {
    console.error('GET /api/v1/room-reservations/[id] failed:', error)
    return apiError('INTERNAL_ERROR', 'Failed to load room reservation.', 500)
  }
}
