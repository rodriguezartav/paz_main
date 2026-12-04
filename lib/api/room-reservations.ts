import { apiError, apiJson } from '@/lib/api/v1'
import { getRoomReservationById } from '@/lib/db/reservations'
import { createRoomReservation, createRoomReservationSchema } from '@/lib/reservations/room-reservation'

/** Body has the multi-guest room reservation shape (as opposed to the legacy single-guest bed booking). */
export function isRoomReservationPayload(json: unknown): boolean {
  return !!json && typeof json === 'object' && ('new_guests' in json || 'guest_ids' in json)
}

export async function handleCreateRoomReservation(json: unknown) {
  const parsed = createRoomReservationSchema.safeParse(json)
  if (!parsed.success) {
    return apiError('INVALID_INPUT', 'Invalid room reservation payload.', 400, parsed.error.flatten())
  }

  try {
    const result = await createRoomReservation(parsed.data)
    if (!result.ok) return apiError(result.code, result.error, result.status)
    const reservation = await getRoomReservationById(result.id)
    return apiJson({ reservation }, 201)
  } catch (error) {
    console.error('POST room reservation failed:', error)
    return apiError('INTERNAL_ERROR', 'Failed to create room reservation.', 500)
  }
}
