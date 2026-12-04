import { getBuildings, getActiveGuests } from '@/lib/db/queries'
import { BuildingsPageClient } from './buildings-page-client'

export default async function BuildingsPage() {
  const [buildings, guests] = await Promise.all([
    getBuildings(),
    getActiveGuests()
  ])
  
  return <BuildingsPageClient initialBuildings={buildings} guests={guests} />
}
