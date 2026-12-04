import { z } from 'zod'
import { countNights, todayInCostaRica, validateStayDates, type ApiErrorCode } from '@/lib/api/v1'
import { getRoomsWithAvailability, type ApiRoom } from '@/lib/api/availability'
import { buildQuote, type ApiQuote } from '@/lib/api/pricing'
import { createClient } from '@/lib/supabase/server'

export const RESERVATION_FIELDS =
  'id, name, email, whatsapp, nationality, gender, age, diet, guest_type, status, arrival_date, departure_date, nightly_rate, room, bed, notes, created_at'

export const createReservationSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    email: z.string().trim().email().max(320),
    gender: z.enum(['female', 'male']),
    diet: z.enum(['eats_all', 'vegetarian', 'vegan']).default('eats_all'),
    guest_type: z.enum(['resident', 'volunteer', 'retreat']).default('resident'),
    arrival_date: z.string(),
    departure_date: z.string(),
    bed_id: z.string().uuid().optional(),
    room_id: z.string().uuid().optional(),
    room_type: z.enum(['private', 'double', 'triple', 'quad']).optional(),
    whatsapp: z.string().trim().max(50).optional().nullable(),
    nationality: z.string().trim().max(100).optional().nullable(),
    age: z.number().int().min(0).max(120).optional().nullable(),
    notes: z.string().trim().max(2000).optional().nullable(),
    source: z.string().trim().max(100).optional(),
  })
  .refine((d) => d.bed_id || d.room_id || d.room_type, {
    message: 'Provide one of bed_id, room_id or room_type.',
    path: ['bed_id'],
  })

export type CreateReservationInput = z.infer<typeof createReservationSchema>

type Failure = { ok: false; code: ApiErrorCode; message: string; status: number }

export type CreateReservationResult =
  | {
      ok: true
      reservation: Record<string, unknown> & {
        id: string
        room: { id: string; name: string; room_type: string; building: unknown }
        bed: { id: string; name: string }
        nights: number
      }
      quote: ApiQuote
    }
  | Failure

function pickBed(rooms: ApiRoom[], body: CreateReservationInput) {
  if (body.bed_id) {
    for (const room of rooms) {
      const bed = room.beds.find((b) => b.id === body.bed_id)
      if (bed) return { room, bed, found: true }
    }
    return { room: null, bed: null, found: false }
  }

  const candidates = body.room_id
    ? rooms.filter((r) => r.id === body.room_id)
    : rooms.filter((r) => r.room_type === body.room_type)

  if (body.room_id && candidates.length === 0) return { room: null, bed: null, found: false }

  for (const room of candidates) {
    const bed = room.beds.find((b) => b.available)
    if (bed) return { room, bed, found: true }
  }
  return { room: candidates[0] || null, bed: null, found: true }
}

export async function createReservation(body: CreateReservationInput, sourceLabel: string): Promise<CreateReservationResult> {
  const dateError = validateStayDates(body.arrival_date, body.departure_date)
  if (dateError) return { ok: false, code: 'INVALID_INPUT', message: dateError, status: 400 }
  if (body.arrival_date < todayInCostaRica()) {
    return { ok: false, code: 'INVALID_INPUT', message: 'arrival_date cannot be in the past.', status: 400 }
  }

  const rooms = await getRoomsWithAvailability({ arrival: body.arrival_date, departure: body.departure_date })
  const { room, bed, found } = pickBed(rooms, body)

  if (!found || !room) {
    return { ok: false, code: 'NOT_FOUND', message: 'The requested room or bed does not exist.', status: 404 }
  }
  if (!bed || !bed.available) {
    return { ok: false, code: 'NO_AVAILABILITY', message: 'No bed is available for the requested dates.', status: 409 }
  }

  const nights = countNights(body.arrival_date, body.departure_date)
  const outcome = await buildQuote({ nights, roomType: room.room_type, guestType: body.guest_type })
  if (!outcome.ok) {
    return { ok: false, code: outcome.code, message: outcome.message, status: outcome.code === 'NO_RATE_FOUND' ? 422 : 400 }
  }

  const supabase = await createClient()
  const sourceNote = `[${sourceLabel}${body.source ? `: ${body.source}` : ''}]`

  const { data: guest, error: insertError } = await supabase
    .from('guests')
    .insert({
      name: body.name,
      email: body.email,
      whatsapp: body.whatsapp || null,
      nationality: body.nationality || null,
      gender: body.gender,
      age: body.age ?? null,
      diet: body.diet,
      guest_type: body.guest_type,
      arrival_date: body.arrival_date,
      departure_date: body.departure_date,
      nightly_rate: outcome.quote.final_nightly_rate,
      status: 'upcoming',
      room: room.name,
      bed: bed.name,
      notes: body.notes ? `${sourceNote} ${body.notes}` : sourceNote,
      check_in_completed: false,
      release_accepted: false,
      health_insurance_confirmed: false,
      media_release_accepted: false,
      orientation_completed: false,
    })
    .select(RESERVATION_FIELDS)
    .single()

  if (insertError || !guest) throw insertError ?? new Error('Guest insert returned no row')

  const { error: bedError } = await supabase.from('guest_beds').insert({
    guest_id: guest.id,
    bed_id: bed.id,
    is_active: true,
    assigned_at: new Date().toISOString(),
  })

  if (bedError) {
    await supabase.from('guests').delete().eq('id', guest.id)
    throw bedError
  }

  return {
    ok: true,
    reservation: {
      ...guest,
      room: { id: room.id, name: room.name, room_type: room.room_type, building: room.building },
      bed: { id: bed.id, name: bed.name },
      nights,
    },
    quote: outcome.quote,
  }
}
