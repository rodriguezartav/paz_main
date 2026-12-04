import { getGuests, getRateRules, getRooms, getScheduledActivities } from '@/lib/db/queries'
import { getDailyMenuTemplates } from '@/lib/db/daily-meals'
import { getRoomReservations } from '@/lib/db/reservations'
import { ReservationsPageClient } from '@/components/reservations/reservations-page-client'
import type { ReservationOptions } from '@/components/reservations/types'

export const metadata = {
  title: 'Room Reservations - Paz Operations',
  description: 'Book rooms for guests and attach meal plans and activities',
}

export default async function ReservationsPage() {
  const [reservations, rooms, guests, templates, activities, rates] = await Promise.all([
    getRoomReservations(),
    getRooms(),
    getGuests(),
    getDailyMenuTemplates(),
    getScheduledActivities(),
    getRateRules(),
  ])

  const residentRate = (roomType: string) =>
    Number(rates.find((r) => r.is_active && r.application_type === 'resident' && r.room_type === roomType)?.base_nightly_rate ?? 0)

  const options: ReservationOptions = {
    rooms: rooms.map((r) => ({
      id: r.id,
      name: r.name,
      room_type: r.room_type,
      building: r.building?.name ?? null,
      default_rate: residentRate(r.room_type),
    })),
    guests: guests.map((g) => ({ id: g.id, name: g.name, email: g.email })),
    mealPlans: templates.map((t) => ({ id: t.id, name: t.name })),
    activities: activities
      .filter((a) => a.status !== 'cancelled')
      .map((a) => ({ id: a.id, title: a.title, date: a.date, start_time: a.start_time })),
  }

  return <ReservationsPageClient reservations={reservations} options={options} />
}
