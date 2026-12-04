import type { NextRequest } from 'next/server'
import { apiError, apiJson, apiOptions, countNights, validateStayDates } from '@/lib/api/v1'
import { createClient } from '@/lib/supabase/server'
import { findOverlappingReservation } from '@/lib/db/reservations'
import { splitEvenly } from '@/lib/reservations/split'

export const dynamic = 'force-dynamic'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const round = (n: number) => Math.round(n * 100) / 100

export function OPTIONS() {
  return apiOptions()
}

/**
 * Public: prices a whole-room booking with optional meal and activity plans, using the
 * same rules as POST /room-reservations (without overrides).
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const roomId = params.get('room_id')
  const arrival = params.get('arrival_date')
  const departure = params.get('departure_date')
  const guests = Number(params.get('guests') ?? '1')
  const planCodes = {
    meal_plan: params.get('meal_plan'),
    activity_plan: params.get('activity_plan'),
  }

  if (!roomId || !UUID_RE.test(roomId)) return apiError('INVALID_INPUT', 'room_id must be a uuid.', 400)
  const dateError = validateStayDates(arrival, departure)
  if (dateError) return apiError('INVALID_INPUT', dateError, 400)
  if (!Number.isInteger(guests) || guests < 1 || guests > 20) {
    return apiError('INVALID_INPUT', 'guests must be an integer from 1 to 20.', 400)
  }

  try {
    const supabase = await createClient()
    const { data: room } = await supabase
      .from('rooms')
      .select('id, name, room_type, nightly_rate, is_bookable')
      .eq('id', roomId)
      .maybeSingle()
    if (!room) return apiError('NOT_FOUND', 'Room not found.', 404)

    const nights = countNights(arrival!, departure!)
    const nightlyRate = Number(room.nightly_rate ?? 0)
    const roomTotal = round(nights * nightlyRate)
    const overlap = room.is_bookable ? await findOverlappingReservation(room.id, arrival!, departure!) : null

    const plans = []
    for (const [category, code] of Object.entries(planCodes)) {
      if (!code) continue
      const { data: product } = await supabase
        .from('reservation_products')
        .select('id, code, name, category, default_price, price_unit, is_active')
        .eq('code', code)
        .maybeSingle()
      if (!product || !product.is_active || product.category !== category) {
        return apiError('NOT_FOUND', `${category} "${code}" not found.`, 404)
      }
      const unitPrice = Number(product.default_price)
      const quantity = product.price_unit === 'per_night' ? Math.max(1, nights) : 1
      const perGuest = round(unitPrice * quantity)
      plans.push({
        category,
        code: product.code,
        name: product.name,
        price_unit: product.price_unit,
        unit_price: unitPrice,
        quantity,
        per_guest: perGuest,
        total: round(perGuest * guests),
      })
    }

    const plansTotal = round(plans.reduce((sum, p) => sum + p.total, 0))
    const roomShares = splitEvenly(roomTotal, guests)

    return apiJson({
      room: { id: room.id, name: room.name, room_type: room.room_type },
      arrival_date: arrival,
      departure_date: departure,
      available: Boolean(room.is_bookable) && !overlap,
      quote: {
        currency: 'USD',
        nights,
        guests,
        nightly_rate: nightlyRate,
        room_total: roomTotal,
        room_share_per_guest: roomShares,
        plans,
        plans_total: plansTotal,
        total: round(roomTotal + plansTotal),
      },
    })
  } catch (error) {
    console.error('GET /api/v1/room-reservations/quote failed:', error)
    return apiError('INTERNAL_ERROR', 'Failed to calculate the quote.', 500)
  }
}
