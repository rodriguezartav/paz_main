'use server'

import { revalidatePath } from 'next/cache'
import { countNights, validateStayDates, todayInCostaRica } from '@/lib/api/v1'
import { getRoomsWithAvailability } from '@/lib/api/availability'
import { buildQuote, type ApiQuote } from '@/lib/api/pricing'
import { createReservation, createReservationSchema } from '@/lib/reservations/create-reservation'

const ROOM_TYPES = ['private', 'double', 'triple', 'quad'] as const
type RoomType = (typeof ROOM_TYPES)[number]

export interface RoomTypeOption {
  room_type: RoomType
  available_beds: number
  quote: ApiQuote | null
}

export type AvailabilityResult = { ok: true; nights: number; options: RoomTypeOption[] } | { ok: false; message: string }

export async function checkAvailabilityAction(arrival: string, departure: string): Promise<AvailabilityResult> {
  const dateError = validateStayDates(arrival, departure)
  if (dateError) return { ok: false, message: dateError }
  if (arrival < todayInCostaRica()) return { ok: false, message: 'Arrival date cannot be in the past.' }

  try {
    const rooms = await getRoomsWithAvailability({ arrival, departure })
    const nights = countNights(arrival, departure)

    const options = await Promise.all(
      ROOM_TYPES.map(async (room_type) => {
        const available_beds = rooms
          .filter((r) => r.room_type === room_type)
          .reduce((sum, r) => sum + r.beds.filter((b) => b.available).length, 0)
        const outcome = await buildQuote({ nights, roomType: room_type, guestType: 'resident' })
        return { room_type, available_beds, quote: outcome.ok ? outcome.quote : null }
      }),
    )

    return { ok: true, nights, options: options.filter((o) => o.quote) }
  } catch (error) {
    console.error('checkAvailabilityAction failed:', error)
    return { ok: false, message: 'Could not check availability. Please try again.' }
  }
}

export type BookingResult =
  | { ok: true; name: string; arrival: string; departure: string; room: string; total: number; currency: string }
  | { ok: false; message: string }

export async function createBookingAction(input: unknown): Promise<BookingResult> {
  const parsed = createReservationSchema.safeParse(input)
  if (!parsed.success) return { ok: false, message: 'Please check the form fields and try again.' }

  // Public bookings always start as a standard guest; staff can change the guest type later.
  const body = { ...parsed.data, guest_type: 'resident' as const, bed_id: undefined, room_id: undefined }

  try {
    const result = await createReservation(body, 'Booked via website')
    if (!result.ok) return { ok: false, message: result.message }

    revalidatePath('/guests')
    revalidatePath('/dashboard')

    return {
      ok: true,
      name: body.name,
      arrival: body.arrival_date,
      departure: body.departure_date,
      room: result.reservation.room.name,
      total: result.quote.total_cost,
      currency: result.quote.currency,
    }
  } catch (error) {
    console.error('createBookingAction failed:', error)
    return { ok: false, message: 'Something went wrong creating your booking. Please try again.' }
  }
}
