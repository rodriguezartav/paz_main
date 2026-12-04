import { getGuests, getRooms } from '@/lib/db/queries'
import { getReservationProducts, getRoomReservations } from '@/lib/db/reservations'
import { ReservationsPageClient } from '@/components/reservations/reservations-page-client'
import type { ReservationOptions } from '@/components/reservations/types'

export const metadata = {
  title: 'Room Reservations - Paz Operations',
  description: 'Book rooms for guests and add meal and activity plans',
}

export default async function ReservationsPage() {
  const [reservations, rooms, guests, products] = await Promise.all([
    getRoomReservations(),
    getRooms(),
    getGuests(),
    getReservationProducts(),
  ])

  const options: ReservationOptions = {
    rooms: rooms
      .filter((r) => r.is_bookable)
      .map((r) => ({
        id: r.id,
        name: r.name,
        room_type: r.room_type,
        building: r.building?.name ?? null,
        nightly_rate: Number(r.nightly_rate ?? 0),
      })),
    guests: guests.map((g) => ({ id: g.id, name: g.name, email: g.email })),
    products,
  }

  return <ReservationsPageClient reservations={reservations} options={options} />
}
