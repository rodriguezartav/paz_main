import { getRooms, getActiveGuests, getBuildings } from '@/lib/db/queries'
import { RoomsPageClient } from './rooms-page-client'

export default async function RoomsPage() {
  const [rooms, guests, buildings] = await Promise.all([
    getRooms(),
    getActiveGuests(),
    getBuildings(),
  ])

  return <RoomsPageClient initialRooms={rooms} guests={guests} buildings={buildings} />
}
