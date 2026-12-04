'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { getSession } from '@/lib/auth/utils'
import { createClient } from '@/lib/supabase/server'
import { createGuest } from '@/lib/db/queries'
import { findOverlappingReservation } from '@/lib/db/reservations'
import { nightsBetween, splitEvenly } from '@/lib/reservations/split'

type Result = { ok: true } | { ok: false; error: string }
type Supabase = Awaited<ReturnType<typeof createClient>>

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date')
const uuid = z.string().uuid()
const price = z.number().min(0, 'Price cannot be negative').max(100_000)

const newGuestSchema = z.object({
  name: z.string().trim().min(1, 'Guest name is required').max(200),
  email: z.string().trim().email('Each new guest needs a valid email').max(320),
  gender: z.enum(['female', 'male']),
  diet: z.enum(['eats_all', 'vegetarian', 'vegan']),
})

const productChoiceSchema = z.object({ product_id: uuid, unit_price: price })

const createReservationSchema = z
  .object({
    room_id: uuid,
    arrival_date: dateSchema,
    departure_date: dateSchema,
    nightly_rate: price,
    notes: z.string().trim().max(2000).optional(),
    guest_ids: z.array(uuid).max(20).default([]),
    new_guests: z.array(newGuestSchema).max(20).default([]),
    meal_plan: productChoiceSchema.nullable().default(null),
    activity_plan: productChoiceSchema.nullable().default(null),
  })
  .refine((d) => d.departure_date > d.arrival_date, {
    message: 'Departure must be after arrival',
    path: ['departure_date'],
  })
  .refine((d) => d.guest_ids.length + d.new_guests.length > 0, {
    message: 'Add at least one guest',
    path: ['guest_ids'],
  })

export type CreateRoomReservationInput = z.input<typeof createReservationSchema>

function revalidateAll() {
  revalidatePath('/reservations')
  revalidatePath('/guests')
  revalidatePath('/bills')
  revalidatePath('/dashboard')
}

function formatMoney(n: number) {
  return `$${n.toFixed(2)}`
}

async function guard<T extends z.ZodTypeAny>(schema: T, input: unknown) {
  const session = await getSession()
  if (!session) return { ok: false as const, error: 'You must be signed in.' }
  const parsed = schema.safeParse(input)
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? 'Invalid input' }
  return { ok: true as const, data: parsed.data as z.infer<T> }
}

interface ReservationRef {
  id: string
  arrival_date: string
  departure_date: string
}

/** Adds a product for each guest: one bill per guest, and one item pointing at that bill. */
async function addProductForGuests(
  supabase: Supabase,
  reservation: ReservationRef,
  productId: string,
  unitPrice: number,
  guestIds: string[]
) {
  const { data: product } = await supabase
    .from('reservation_products')
    .select('id, category, name, price_unit')
    .eq('id', productId)
    .single()
  if (!product) throw new Error('Product not found.')

  const nights = nightsBetween(reservation.arrival_date, reservation.departure_date)
  const quantity = product.price_unit === 'per_night' ? Math.max(1, nights) : 1
  const total = Math.round(unitPrice * quantity * 100) / 100
  const unitLabel = product.price_unit === 'per_night' ? `${quantity} night${quantity === 1 ? '' : 's'} @ ${formatMoney(unitPrice)}` : formatMoney(unitPrice)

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

export async function createRoomReservationAction(input: CreateRoomReservationInput): Promise<Result> {
  const g = await guard(createReservationSchema, input)
  if (!g.ok) return g
  const d = g.data

  const supabase = await createClient()

  const { data: room } = await supabase.from('rooms').select('id, name, is_bookable').eq('id', d.room_id).single()
  if (!room) return { ok: false, error: 'Room not found.' }
  if (!room.is_bookable) return { ok: false, error: `${room.name} is not bookable.` }

  if (await findOverlappingReservation(d.room_id, d.arrival_date, d.departure_date)) {
    return { ok: false, error: `${room.name} already has a reservation overlapping these dates.` }
  }

  const nights = nightsBetween(d.arrival_date, d.departure_date)
  const totalCost = Math.round(nights * d.nightly_rate * 100) / 100

  const { data: reservation, error: resError } = await supabase
    .from('room_reservations')
    .insert({
      room_id: d.room_id,
      arrival_date: d.arrival_date,
      departure_date: d.departure_date,
      nightly_rate: d.nightly_rate,
      total_cost: totalCost,
      notes: d.notes || null,
    })
    .select('id, arrival_date, departure_date')
    .single()
  if (resError || !reservation) return { ok: false, error: 'Could not create the reservation.' }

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
        description: `${room.name}: ${nights} night${nights === 1 ? '' : 's'} @ ${formatMoney(d.nightly_rate)}/night (${d.arrival_date} to ${d.departure_date})${splitNote}`,
        amount: shares[i],
        tax: 0,
        total: shares[i],
        amount_paid: 0,
        amount_due: shares[i],
        status: 'unpaid',
        due_date: d.arrival_date,
      }))
    )
    if (billError) throw billError

    for (const choice of [d.meal_plan, d.activity_plan]) {
      if (choice) await addProductForGuests(supabase, reservation, choice.product_id, choice.unit_price, guestIds)
    }
  } catch {
    await supabase.from('guest_bills').delete().eq('reservation_id', reservation.id)
    await supabase.from('room_reservations').delete().eq('id', reservation.id)
    if (createdGuestIds.length) await supabase.from('guests').delete().in('id', createdGuestIds)
    return { ok: false, error: 'Could not finish creating the reservation. Nothing was saved.' }
  }

  revalidateAll()
  return { ok: true }
}

const linkSchema = z.object({ reservationId: uuid, targetId: uuid })

export async function addGuestToReservationAction(reservationId: string, guestId: string): Promise<Result> {
  const g = await guard(linkSchema, { reservationId, targetId: guestId })
  if (!g.ok) return g
  const supabase = await createClient()

  const { data: reservation } = await supabase
    .from('room_reservations')
    .select('arrival_date, departure_date, room:rooms(name)')
    .eq('id', reservationId)
    .single()
  if (!reservation) return { ok: false, error: 'Reservation not found.' }

  const { error } = await supabase.from('room_reservation_guests').insert({ reservation_id: reservationId, guest_id: guestId })
  if (error) return { ok: false, error: error.code === '23505' ? 'Guest is already in this reservation.' : 'Could not add guest.' }

  const room = reservation.room as unknown as { name: string } | null
  await supabase
    .from('guests')
    .update({ arrival_date: reservation.arrival_date, departure_date: reservation.departure_date, room: room?.name ?? null })
    .eq('id', guestId)

  revalidateAll()
  return { ok: true }
}

export async function removeGuestFromReservationAction(reservationId: string, guestId: string): Promise<Result> {
  const g = await guard(linkSchema, { reservationId, targetId: guestId })
  if (!g.ok) return g
  const supabase = await createClient()

  const { data: items } = await supabase
    .from('room_reservation_items')
    .select('id, bill_id')
    .eq('reservation_id', reservationId)
    .eq('guest_id', guestId)
  const billIds = (items ?? []).flatMap((i) => (i.bill_id ? [i.bill_id] : []))
  if (billIds.length) await supabase.from('guest_bills').delete().in('id', billIds).eq('amount_paid', 0)
  await supabase.from('room_reservation_items').delete().eq('reservation_id', reservationId).eq('guest_id', guestId)

  const { error } = await supabase
    .from('room_reservation_guests')
    .delete()
    .eq('reservation_id', reservationId)
    .eq('guest_id', guestId)
  if (error) return { ok: false, error: 'Could not remove guest.' }
  revalidateAll()
  return { ok: true }
}

const addItemSchema = z.object({
  reservation_id: uuid,
  product_id: uuid,
  unit_price: price,
  guest_ids: z.array(uuid).min(1, 'Choose at least one guest').max(20),
})

export type AddReservationItemInput = z.input<typeof addItemSchema>

export async function addReservationItemAction(input: AddReservationItemInput): Promise<Result> {
  const g = await guard(addItemSchema, input)
  if (!g.ok) return g
  const d = g.data
  const supabase = await createClient()

  const { data: reservation } = await supabase
    .from('room_reservations')
    .select('id, arrival_date, departure_date, room_reservation_guests(guest_id)')
    .eq('id', d.reservation_id)
    .single()
  if (!reservation) return { ok: false, error: 'Reservation not found.' }

  const members = new Set((reservation.room_reservation_guests ?? []).map((x: { guest_id: string }) => x.guest_id))
  const guestIds = Array.from(new Set(d.guest_ids)).filter((id) => members.has(id))
  if (guestIds.length === 0) return { ok: false, error: 'Those guests are not in this reservation.' }

  try {
    await addProductForGuests(supabase, reservation, d.product_id, d.unit_price, guestIds)
  } catch {
    return { ok: false, error: 'Could not add the plan.' }
  }

  revalidateAll()
  return { ok: true }
}

export async function removeReservationItemAction(itemId: string): Promise<Result> {
  const g = await guard(uuid, itemId)
  if (!g.ok) return g
  const supabase = await createClient()

  const { data: item } = await supabase
    .from('room_reservation_items')
    .select('id, bill:guest_bills(id, amount_paid)')
    .eq('id', itemId)
    .single()
  if (!item) return { ok: false, error: 'Item not found.' }

  const bill = item.bill as unknown as { id: string; amount_paid: number } | null
  if (bill && Number(bill.amount_paid) > 0) {
    return { ok: false, error: 'This plan has payments on its bill. Refund or adjust the bill first.' }
  }

  const { error } = await supabase.from('room_reservation_items').delete().eq('id', itemId)
  if (error) return { ok: false, error: 'Could not remove the plan.' }
  if (bill) await supabase.from('guest_bills').delete().eq('id', bill.id)

  revalidateAll()
  return { ok: true }
}

const updateProductSchema = z.object({
  id: uuid,
  default_price: price,
  price_unit: z.enum(['per_night', 'per_stay']),
  is_active: z.boolean(),
})

export async function updateReservationProductAction(input: z.input<typeof updateProductSchema>): Promise<Result> {
  const g = await guard(updateProductSchema, input)
  if (!g.ok) return g
  const { id, ...patch } = g.data
  const supabase = await createClient()
  const { error } = await supabase
    .from('reservation_products')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) return { ok: false, error: 'Could not save the plan price.' }
  revalidatePath('/reservations')
  return { ok: true }
}

export async function deleteRoomReservationAction(reservationId: string): Promise<Result> {
  const g = await guard(uuid, reservationId)
  if (!g.ok) return g
  const supabase = await createClient()

  // Unpaid bills go with the reservation; bills with payments are kept for the record.
  await supabase.from('guest_bills').delete().eq('reservation_id', reservationId).eq('amount_paid', 0)
  const { error } = await supabase.from('room_reservations').delete().eq('id', reservationId)
  if (error) return { ok: false, error: 'Could not delete reservation.' }

  revalidateAll()
  return { ok: true }
}
