import { getReservationProducts } from '@/lib/db/reservations'
import { PlansPageClient } from '@/components/plans/plans-page-client'

export const metadata = { title: 'Meal & Activity Plans' }

export default async function PlansPage() {
  const products = await getReservationProducts()
  return <PlansPageClient products={products} />
}
