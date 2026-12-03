import { getGuestsWithPayments } from '@/lib/db/queries'
import { GuestsPageClient } from './guests-page-client'

export default async function GuestsPage() {
  const guestsWithPayments = await getGuestsWithPayments()

  return <GuestsPageClient guestsWithPayments={guestsWithPayments} />
}
