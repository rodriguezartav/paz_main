'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { getSession } from '@/lib/auth/utils'
import { createClient } from '@/lib/supabase/server'
import { createGuest } from '@/lib/db/queries'
import { findOverlappingReservation } from '@/lib/db/reservations'
import { nightsBetween, splitEvenly } from '@/lib/reservations/split'

type Result = { ok: true } | { ok: false; error: string }

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date')
const uuid = z.string().uuid()

const newGuestSchema = z.object({
  name: z.string().trim().min(1, 'Guest name is required').max(200),
  email: z.string().trim().email('Each new guest needs a valid email').max(320),
  gender: z.enum(['female', 'male']),
  diet: z.enum(['eats_all', 'vegetarian', 'vegan']),
})

const createReservationSchema = z
  .object({
    room_id: uuid,
    arrival_date: dateSchema,
    departure_date: dateSchema,
    nightly_rate: z.number().min(0).max(100_000),
    notes: z.string().trim().max(2000).optional(),
    guest_ids: z.array(uuid).max(20).default([]),
    new_guests: z.array(newGuestSchema).max(20).default([]),
    meal_plan_ids: z.array(uuid).max(50).default([]),
    activity_ids: z.array(uuid).max(100).default([]),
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

export async function createRoomReservationAction(input: CreateRoomReservationInput): Promise<Result> {
  const session = await getSession()
  if (!session) return { ok: false, error: 'You must be signed in.' }

  const parsed = createReservationSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }
  const d = parsed.data

  const supabase = await createClient()

  const { data: room } = await supabase.from('rooms').select('id, name').eq('id', d.room_id).single()
  if (!room) return { ok: false, error: 'Room not found.' }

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
    .select('id')
    .single()
  if (resError || !reservation) return { ok: false, error: 'Could not create the reservation.' }

  const createdGuestIds: string[] = []
  try {
    for (const g of d.new_guests) {
      const guest = await createGuest({
        ...g,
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

    const inserts = [
      supabase.from('room_reservation_guests').insert(guestIds.map((guest_id) => ({ reservation_id: reservation.id, guest_id }))),
      d.meal_plan_ids.length
        ? supabase.from('room_reservation_meal_plans').insert(
            d.meal_plan_ids.map((daily_menu_template_id) => ({ reservation_id: reservation.id, daily_menu_template_id }))
          )
        : null,
      d.activity_ids.length
        ? supabase.from('room_reservation_activities').insert(
            d.activity_ids.map((activity_id) => ({ reservation_id: reservation.id, activity_id }))
          )
        : null,
    ]
    for (const res of await Promise.all(inserts)) {
      if (res?.error) throw res.error
    }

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
  } catch {
    await supabase.from('guest_bills').delete().eq('reservation_id', reservation.id)
    await supabase.from('room_reservations').delete().eq('id', reservation.id)
    if (createdGuestIds.length) await supabase.from('guests').delete().in('id', createdGuestIds)
    return { ok: false, error: 'Could not finish creating the reservation. Nothing was saved.' }
  }

  revalidateAll()
  return { ok: true }
}

async function guard<T extends z.ZodTypeAny>(schema: T, input: unknown) {
  const session = await getSession()
  if (!session) return { ok: false as const, error: 'You must be signed in.' }
  const parsed = schema.safeParse(input)
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? 'Invalid input' }
  return { ok: true as const, data: parsed.data as z.infer<T> }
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
  const { error } = await supabase
    .from('room_reservation_guests')
    .delete()
    .eq('reservation_id', reservationId)
    .eq('guest_id', guestId)
  if (error) return { ok: false, error: 'Could not remove guest.' }
  revalidateAll()
  return { ok: true }
}

export async function addMealPlanToReservationAction(reservationId: string, templateId: string): Promise<Result> {
  const g = await guard(linkSchema, { reservationId, targetId: templateId })
  if (!g.ok) return g
  const supabase = await createClient()
  const { error } = await supabase
    .from('room_reservation_meal_plans')
    .insert({ reservation_id: reservationId, daily_menu_template_id: templateId })
  if (error) return { ok: false, error: error.code === '23505' ? 'Meal plan already added.' : 'Could not add meal plan.' }
  revalidatePath('/reservations')
  return { ok: true }
}

export async function removeMealPlanFromReservationAction(reservationId: string, templateId: string): Promise<Result> {
  const g = await guard(linkSchema, { reservationId, targetId: templateId })
  if (!g.ok) return g
  const supabase = await createClient()
  const { error } = await supabase
    .from('room_reservation_meal_plans')
    .delete()
    .eq('reservation_id', reservationId)
    .eq('daily_menu_template_id', templateId)
  if (error) return { ok: false, error: 'Could not remove meal plan.' }
  revalidatePath('/reservations')
  return { ok: true }
}

export async function addActivityToReservationAction(reservationId: string, activityId: string): Promise<Result> {
  const g = await guard(linkSchema, { reservationId, targetId: activityId })
  if (!g.ok) return g
  const supabase = await createClient()
  const { error } = await supabase
    .from('room_reservation_activities')
    .insert({ reservation_id: reservationId, activity_id: activityId })
  if (error) return { ok: false, error: error.code === '23505' ? 'Activity already added.' : 'Could not add activity.' }
  revalidatePath('/reservations')
  return { ok: true }
}

export async function removeActivityFromReservationAction(reservationId: string, activityId: string): Promise<Result> {
  const g = await guard(linkSchema, { reservationId, targetId: activityId })
  if (!g.ok) return g
  const supabase = await createClient()
  const { error } = await supabase
    .from('room_reservation_activities')
    .delete()
    .eq('reservation_id', reservationId)
    .eq('activity_id', activityId)
  if (error) return { ok: false, error: 'Could not remove activity.' }
  revalidatePath('/reservations')
  return { ok: true }
}

export async function deleteRoomReservationAction(reservationId: string): Promise<Result> {
  const g = await guard(uuid, reservationId)
  if (!g.ok) return g
  const supabase = await createClient()

  // Unpaid room bills go with the reservation; bills with payments are kept for the record.
  await supabase.from('guest_bills').delete().eq('reservation_id', reservationId).eq('amount_paid', 0)
  const { error } = await supabase.from('room_reservations').delete().eq('id', reservationId)
  if (error) return { ok: false, error: 'Could not delete reservation.' }

  revalidateAll()
  return { ok: true }
}
