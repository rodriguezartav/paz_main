import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { GuestDetailsPanel } from '@/components/guests/guest-details-panel'
import { getGuestById, getPaymentByGuestId, getRooms, getGuestBillsByGuestId } from '@/lib/db/queries'
import { ArrowLeft } from 'lucide-react'

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function GuestDetailsPage({ params }: PageProps) {
  const { id } = await params
  const guest = await getGuestById(id)
  
  if (!guest) {
    notFound()
  }

  const [payment, rooms, bills] = await Promise.all([
    getPaymentByGuestId(id),
    getRooms(),
    getGuestBillsByGuestId(id)
  ])

  return (
    <div className="space-y-6">
      <Link href="/guests">
        <Button variant="ghost" size="sm" className="gap-2">
          <ArrowLeft className="h-4 w-4" />
          Back to Guests
        </Button>
      </Link>
      
      <GuestDetailsPanel guest={guest} payment={payment} rooms={rooms} bills={bills} />
    </div>
  )
}
