'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { getSession } from '@/lib/auth/utils'
import { createClient } from '@/lib/supabase/server'
import {
  addPlanToReservation,
  createRoomReservation,
  createRoomReservationSchema,
} from '@/lib/reservations/room-reservation'

type Result = { ok: true } | { ok: false; error: string }
const uuid = z.string().uuid()
const price = z.number().min(0, 'Price cannot be negative').max(100_000)

export type CreateRoomReservationInput = z.input<typeof createRoomReservationSchema>

function revalidateAll() {
  revalidatePath('/reservations')
  revalidatePath('/guests')
  revalidatePath('/bills')
  revalidatePath('/dashboard')
}

async function guard<T extends z.ZodTypeAny>(schema: T, input: unknown) {
  const session = await getSession()
  if (!session) return { ok: false as const, error: 'You must be signed in.' }
  const parsed = schema.safeParse(input)
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? 'Invalid input' }
  return { ok: true as const, data: parsed.data as z.infer<T> }
}

export async function createRoomReservationAction(input: CreateRoomReservationInput): Promise<Result> {
  const g = await guard(createRoomReservationSchema, input)
  if (!g.ok) return g
  const result = await createRoomReservation(g.data)
  if (!result.ok) return { ok: false, error: result.error }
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
  const { reservation_id, ...plan } = g.data
  const result = await addPlanToReservation(reservation_id, plan)
  if (!result.ok) return { ok: false, error: result.error }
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
