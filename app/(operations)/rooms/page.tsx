import { getRooms, getActiveGuests } from '@/lib/db/queries'
import { RoomsPageClient } from './rooms-page-client'

export default async function RoomsPage() {
  const [rooms, guests] = await Promise.all([
    getRooms(),
    getActiveGuests()
  ])

  return <RoomsPageClient initialRooms={rooms} guests={guests} />
}
