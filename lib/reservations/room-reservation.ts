import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { createGuest } from '@/lib/db/queries'
import { findOverlappingReservation } from '@/lib/db/reservations'
import { nightsBetween, splitEvenly } from '@/lib/reservations/split'

type Supabase = Awaited<ReturnType<typeof createClient>>

export type RoomReservationFailure = {
  ok: false
  code: 'INVALID_INPUT' | 'NOT_FOUND' | 'CONFLICT' | 'INTERNAL_ERROR'
  error: string
  status: number
}

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Dates must be YYYY-MM-DD')
const uuid = z.string().uuid()
const price = z.number().min(0, 'Price cannot be negative').max(100_000)

export const newGuestSchema = z.object({
  name: z.string().trim().min(1, 'Guest name is required').max(200),
  email: z.string().trim().email('Each new guest needs a valid email').max(320),
  gender: z.enum(['female', 'male']),
  diet: z.enum(['eats_all', 'vegetarian', 'vegan']).default('eats_all'),
  whatsapp: z.string().trim().max(50).optional(),
  nationality: z.string().trim().max(100).optional(),
})

/** A plan reference by id or code. Omit unit_price to use the plan's default price. */
export const planChoiceSchema = z
  .object({
    product_id: uuid.optional(),
    code: z.string().trim().min(1).max(100).optional(),
    unit_price: price.optional(),
  })
  .refine((p) => p.product_id || p.code, { message: 'Plan needs product_id or code' })

export const createRoomReservationSchema = z
  .object({
    room_id: uuid,
    arrival_date: dateSchema,
    departure_date: dateSchema,
    /** Override the room's nightly price. Defaults to the room's nightly_rate. */
    nightly_rate: price.optional(),
    notes: z.string().trim().max(2000).optional(),
    guest_ids: z.array(uuid).max(20).default([]),
    new_guests: z.array(newGuestSchema).max(20).default([]),
    meal_plan: planChoiceSchema.nullable().default(null),
    activity_plan: planChoiceSchema.nullable().default(null),
  })
  .refine((d) => d.departure_date > d.arrival_date, {
    message: 'Departure must be after arrival',
    path: ['departure_date'],
  })
  .refine((d) => d.guest_ids.length + d.new_guests.length > 0, {
    message: 'Add at least one guest',
    path: ['guest_ids'],
  })

export type CreateRoomReservationData = z.infer<typeof createRoomReservationSchema>
export type PlanChoice = z.infer<typeof planChoiceSchema>

function formatMoney(n: number) {
  return `$${n.toFixed(2)}`
}

async function resolveProduct(supabase: Supabase, choice: PlanChoice, expectedCategory?: 'meal_plan' | 'activity_plan') {
  let query = supabase.from('reservation_products').select('id, category, name, price_unit, default_price, is_active')
  query = choice.product_id ? query.eq('id', choice.product_id) : query.eq('code', choice.code!)
  const { data: product } = await query.maybeSingle()
  if (!product) return null
  if (expectedCategory && product.category !== expectedCategory) return null
  return product
}

interface ReservationRef {
  id: string
  arrival_date: string
  departure_date: string
}

/** Adds a plan for each guest: one bill per guest, and one item pointing at that bill. */
export async function addPlanForGuests(
  supabase: Supabase,
  reservation: ReservationRef,
  choice: PlanChoice,
  guestIds: string[],
  expectedCategory?: 'meal_plan' | 'activity_plan',
) {
  const product = await resolveProduct(supabase, choice, expectedCategory)
  if (!product) throw new PlanNotFoundError(choice.code ?? choice.product_id ?? '')

  const unitPrice = choice.unit_price ?? Number(product.default_price)
  const nights = nightsBetween(reservation.arrival_date, reservation.departure_date)
  const quantity = product.price_unit === 'per_night' ? Math.max(1, nights) : 1
  const total = Math.round(unitPrice * quantity * 100) / 100
  const unitLabel =
    product.price_unit === 'per_night'
      ? `${quantity} night${quantity === 1 ? '' : 's'} @ ${formatMoney(unitPrice)}`
      : formatMoney(unitPrice)

  for (const guestId of guestIds) {
    const { data: bill, error: billError } = await supabase
      .from('guest_bills')
      .insert({
        guest_id: guestId,
        reservation_id: reservation.id,
        description: `${product.name}: ${unitLabel} (${reservation.arrival_date} to ${reservation.departure_date})`,
        amount: total,
        tax: 0,
        total,
        amount_paid: 0,
        amount_due: total,
        status: 'unpaid',
        due_date: reservation.arrival_date,
      })
      .select('id')
      .single()
    if (billError || !bill) throw billError ?? new Error('Could not create bill.')

    const { error: itemError } = await supabase.from('room_reservation_items').insert({
      reservation_id: reservation.id,
      guest_id: guestId,
      product_id: product.id,
      category: product.category,
      name: product.name,
      unit_price: unitPrice,
      quantity,
      total,
      bill_id: bill.id,
    })
    if (itemError) {
      await supabase.from('guest_bills').delete().eq('id', bill.id)
      throw itemError
    }
  }
}

export class PlanNotFoundError extends Error {
  constructor(ref: string) {
    super(`Plan not found: ${ref}`)
  }
}

/**
 * Creates a room reservation, its guests, one room bill per guest (room cost split evenly),
 * and optional meal/activity plans billed per guest. Rolls back on failure.
 */
export async function createRoomReservation(
  d: CreateRoomReservationData,
): Promise<{ ok: true; id: string } | RoomReservationFailure> {
  const supabase = await createClient()

  const { data: room } = await supabase
    .from('rooms')
    .select('id, name, is_bookable, nightly_rate')
    .eq('id', d.room_id)
    .maybeSingle()
  if (!room) return { ok: false, code: 'NOT_FOUND', error: 'Room not found.', status: 404 }
  if (!room.is_bookable) return { ok: false, code: 'CONFLICT', error: `${room.name} is not bookable.`, status: 409 }

  if (await findOverlappingReservation(d.room_id, d.arrival_date, d.departure_date)) {
    return {
      ok: false,
      code: 'CONFLICT',
      error: `${room.name} already has a reservation overlapping these dates.`,
      status: 409,
    }
  }

  for (const [label, choice, category] of [
    ['meal_plan', d.meal_plan, 'meal_plan'],
    ['activity_plan', d.activity_plan, 'activity_plan'],
  ] as const) {
    if (choice && !(await resolveProduct(supabase, choice, category))) {
      return { ok: false, code: 'NOT_FOUND', error: `${label} not found.`, status: 404 }
    }
  }

  const { data: existingGuests } = d.guest_ids.length
    ? await supabase.from('guests').select('id').in('id', d.guest_ids)
    : { data: [] as { id: string }[] }
  if ((existingGuests ?? []).length !== new Set(d.guest_ids).size) {
    return { ok: false, code: 'NOT_FOUND', error: 'One or more guest_ids were not found.', status: 404 }
  }

  const nightlyRate = d.nightly_rate ?? Number(room.nightly_rate ?? 0)
  const nights = nightsBetween(d.arrival_date, d.departure_date)
  const totalCost = Math.round(nights * nightlyRate * 100) / 100

  const { data: reservation, error: resError } = await supabase
    .from('room_reservations')
    .insert({
      room_id: d.room_id,
      arrival_date: d.arrival_date,
      departure_date: d.departure_date,
      nightly_rate: nightlyRate,
      total_cost: totalCost,
      notes: d.notes || null,
    })
    .select('id, arrival_date, departure_date')
    .single()
  if (resError || !reservation) {
    return { ok: false, code: 'INTERNAL_ERROR', error: 'Could not create the reservation.', status: 500 }
  }

  const createdGuestIds: string[] = []
  try {
    for (const ng of d.new_guests) {
      const guest = await createGuest({
        ...ng,
        guest_type: 'resident',
        arrival_date: d.arrival_date,
        departure_date: d.departure_date,
        check_in_time: '15:00',
        check_out_time: '11:00',
      })
      createdGuestIds.push(guest.id)
    }

    const guestIds = Array.from(new Set([...d.guest_ids, ...createdGuestIds]))

    const { error: stayError } = await supabase
      .from('guests')
      .update({ arrival_date: d.arrival_date, departure_date: d.departure_date, room: room.name })
      .in('id', guestIds)
    if (stayError) throw stayError

    const { error: linkError } = await supabase
      .from('room_reservation_guests')
      .insert(guestIds.map((guest_id) => ({ reservation_id: reservation.id, guest_id })))
    if (linkError) throw linkError

    const shares = splitEvenly(totalCost, guestIds.length)
    const splitNote = guestIds.length > 1 ? `, split ${guestIds.length} ways` : ''
    const { error: billError } = await supabase.from('guest_bills').insert(
      guestIds.map((guest_id, i) => ({
        guest_id,
        reservation_id: reservation.id,
        description: `${room.name}: ${nights} night${nights === 1 ? '' : 's'} @ ${formatMoney(nightlyRate)}/night (${d.arrival_date} to ${d.departure_date})${splitNote}`,
        amount: shares[i],
        tax: 0,
        total: shares[i],
        amount_paid: 0,
        amount_due: shares[i],
        status: 'unpaid',
        due_date: d.arrival_date,
      })),
    )
    if (billError) throw billError

    if (d.meal_plan) await addPlanForGuests(supabase, reservation, d.meal_plan, guestIds, 'meal_plan')
    if (d.activity_plan) await addPlanForGuests(supabase, reservation, d.activity_plan, guestIds, 'activity_plan')
  } catch (error) {
    console.error('createRoomReservation failed:', error)
    await supabase.from('guest_bills').delete().eq('reservation_id', reservation.id)
    await supabase.from('room_reservations').delete().eq('id', reservation.id)
    if (createdGuestIds.length) await supabase.from('guests').delete().in('id', createdGuestIds)
    return {
      ok: false,
      code: 'INTERNAL_ERROR',
      error: 'Could not finish creating the reservation. Nothing was saved.',
      status: 500,
    }
  }

  return { ok: true, id: reservation.id }
}

export const addPlanSchema = z
  .object({
    product_id: uuid.optional(),
    code: z.string().trim().min(1).max(100).optional(),
    unit_price: price.optional(),
    /** Guests to bill. Defaults to every guest in the reservation. */
    guest_ids: z.array(uuid).max(20).optional(),
  })
  .refine((p) => p.product_id || p.code, { message: 'Plan needs product_id or code' })

export async function addPlanToReservation(
  reservationId: string,
  input: z.infer<typeof addPlanSchema>,
): Promise<{ ok: true } | RoomReservationFailure> {
  const supabase = await createClient()
  const { data: reservation } = await supabase
    .from('room_reservations')
    .select('id, arrival_date, departure_date, room_reservation_guests(guest_id)')
    .eq('id', reservationId)
    .maybeSingle()
  if (!reservation) return { ok: false, code: 'NOT_FOUND', error: 'Reservation not found.', status: 404 }

  const members = (reservation.room_reservation_guests ?? []).map((x: { guest_id: string }) => x.guest_id)
  const memberSet = new Set(members)
  const guestIds = input.guest_ids ? Array.from(new Set(input.guest_ids)).filter((id) => memberSet.has(id)) : members
  if (guestIds.length === 0) {
    return { ok: false, code: 'INVALID_INPUT', error: 'Those guests are not in this reservation.', status: 400 }
  }

  try {
    await addPlanForGuests(supabase, reservation, input, guestIds)
  } catch (error) {
    if (error instanceof PlanNotFoundError) return { ok: false, code: 'NOT_FOUND', error: 'Plan not found.', status: 404 }
    console.error('addPlanToReservation failed:', error)
    return { ok: false, code: 'INTERNAL_ERROR', error: 'Could not add the plan.', status: 500 }
  }
  return { ok: true }
}
