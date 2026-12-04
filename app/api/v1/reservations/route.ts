import type { NextRequest } from 'next/server'
import { apiError, apiJson, apiOptions, isValidDate, requireApiKey } from '@/lib/api/v1'
import { createClient } from '@/lib/supabase/server'
import { handleCreateRoomReservation, isRoomReservationPayload } from '@/lib/api/room-reservations'
import { RESERVATION_FIELDS, createReservation, createReservationSchema } from '@/lib/reservations/create-reservation'

export const dynamic = 'force-dynamic'

const STATUSES = ['upcoming', 'checked_in', 'staying', 'checking_out_today', 'checked_out', 'cancelled']

export function OPTIONS() {
  return apiOptions()
}

export async function GET(request: NextRequest) {
  const authError = requireApiKey(request)
  if (authError) return authError

  const params = request.nextUrl.searchParams
  const from = params.get('from')
  const to = params.get('to')
  const status = params.get('status')
  const email = params.get('email')

  if ((from && !isValidDate(from)) || (to && !isValidDate(to))) {
    return apiError('INVALID_INPUT', 'from and to must be YYYY-MM-DD.', 400)
  }
  if (status && !STATUSES.includes(status)) {
    return apiError('INVALID_INPUT', `status must be one of: ${STATUSES.join(', ')}.`, 400)
  }

  try {
    const supabase = await createClient()
    let query = supabase.from('guests').select(RESERVATION_FIELDS).order('arrival_date', { ascending: true }).limit(500)

    if (from) query = query.gte('departure_date', from)
    if (to) query = query.lte('arrival_date', to)
    if (status) query = query.eq('status', status)
    if (email) query = query.ilike('email', email)

    const { data, error } = await query
    if (error) throw error

    return apiJson({ count: data?.length || 0, reservations: data || [] })
  } catch (error) {
    console.error('GET /api/v1/reservations failed:', error)
    return apiError('INTERNAL_ERROR', 'Failed to load reservations.', 500)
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

  if (isRoomReservationPayload(json)) return handleCreateRoomReservation(json)

  const parsed = createReservationSchema.safeParse(json)
  if (!parsed.success) {
    return apiError('INVALID_INPUT', 'Invalid reservation payload.', 400, parsed.error.flatten())
  }

  try {
    const result = await createReservation(parsed.data, 'Booked via API')
    if (!result.ok) return apiError(result.code, result.message, result.status)
    return apiJson({ reservation: result.reservation, quote: result.quote }, 201)
  } catch (error) {
    console.error('POST /api/v1/reservations failed:', error)
    return apiError('INTERNAL_ERROR', 'Failed to create reservation.', 500)
  }
}
