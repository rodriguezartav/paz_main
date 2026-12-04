import { getGuestBills, getGuests } from '@/lib/db/queries'
import { BillsPageClient } from './bills-page-client'

export const metadata = {
  title: 'Bills - Paz Operations',
  description: 'Manage guest bills',
}

export default async function BillsPage() {
  const [bills, guests] = await Promise.all([
    getGuestBills(),
    getGuests()
  ])
  
  return <BillsPageClient initialBills={bills} guests={guests} />
}
