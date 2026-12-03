'use server'

import { deleteGuest, updateGuest, assignGuestToBed, createGuestBill } from '@/lib/db/queries'
import { revalidatePath } from 'next/cache'

export async function deleteGuestAction(id: string) {
  await deleteGuest(id)
  revalidatePath('/guests')
  revalidatePath('/dashboard')
}

export async function markGuestCheckedInAction(id: string) {
  await updateGuest(id, {
    check_in_completed: true,
    status: 'checked_in'
  })
  revalidatePath('/guests')
  revalidatePath(`/guests/${id}`)
  revalidatePath('/dashboard')
}

export async function markGuestCheckedOutAction(id: string) {
  await updateGuest(id, {
    status: 'checked_out'
  })
  revalidatePath('/guests')
  revalidatePath(`/guests/${id}`)
  revalidatePath('/dashboard')
}

export async function updateGuestChecklistAction(
  id: string, 
  field: 'release_accepted' | 'health_insurance_confirmed' | 'media_release_accepted' | 'orientation_completed',
  value: boolean
) {
  await updateGuest(id, { [field]: value })
  revalidatePath(`/guests/${id}`)
}

export async function assignBedToGuestAction(guestId: string, bedId: string) {
  await assignGuestToBed(guestId, bedId)
  revalidatePath('/guests')
  revalidatePath(`/guests/${guestId}`)
  revalidatePath('/rooms')
  revalidatePath('/dashboard')
}

export async function updateGuestStayAction(
  id: string,
  data: {
    arrival_date?: string
    departure_date?: string
    guest_type?: 'volunteer' | 'resident' | 'retreat'
    guest_since?: string | null
    nightly_rate?: number | null
    notes?: string | null
  }
) {
  await updateGuest(id, data)
  revalidatePath('/guests')
  revalidatePath(`/guests/${id}`)
  revalidatePath('/dashboard')
}

export async function createStayBillAction(
  guestId: string,
  arrivalDate: string,
  departureDate: string,
  nightlyRate: number
) {
  // Calculate nights
  const arrival = new Date(arrivalDate)
  const departure = new Date(departureDate)
  const nights = Math.ceil((departure.getTime() - arrival.getTime()) / (1000 * 60 * 60 * 24))
  
  if (nights <= 0) {
    throw new Error('Invalid date range')
  }
  
  const amount = nights * nightlyRate
  const tax = 0 // No tax by default
  const total = amount + tax
  
  const bill = await createGuestBill({
    guest_id: guestId,
    description: `Stay: ${nights} nights @ $${nightlyRate}/night (${arrivalDate} to ${departureDate})`,
    amount,
    tax,
    total,
    amount_paid: 0,
    amount_due: total,
    status: 'unpaid',
    payment_details: null,
    due_date: arrivalDate, // Due on arrival
  })
  
  revalidatePath('/guests')
  revalidatePath(`/guests/${guestId}`)
  revalidatePath('/bills')
  
  return bill
}
