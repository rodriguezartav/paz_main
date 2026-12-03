'use server'

import { z } from 'zod'
import { deleteGuest, updateGuest, assignGuestToBed, createGuestBill, createGuest } from '@/lib/db/queries'
import { getSession } from '@/lib/auth/utils'
import { revalidatePath } from 'next/cache'

const timeSchema = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Invalid time')
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date')

const newGuestSchema = z
  .object({
    name: z.string().trim().min(1, 'Name is required').max(200),
    email: z.string().trim().email('Valid email is required').max(320),
    whatsapp: z.string().trim().max(50).optional(),
    nationality: z.string().trim().max(100).optional(),
    gender: z.enum(['female', 'male']),
    age: z.number().int().min(0).max(120).nullable().optional(),
    diet: z.enum(['eats_all', 'vegetarian', 'vegan']),
    guest_type: z.enum(['volunteer', 'resident', 'retreat']),
    arrival_date: dateSchema,
    departure_date: dateSchema,
    check_in_time: timeSchema,
    check_out_time: timeSchema,
    nightly_rate: z.number().min(0).nullable().optional(),
    notes: z.string().trim().max(2000).optional(),
  })
  .refine((d) => d.departure_date > d.arrival_date, {
    message: 'Departure must be after arrival',
    path: ['departure_date'],
  })

export type NewGuestInput = z.input<typeof newGuestSchema>

export async function createGuestAction(
  input: NewGuestInput
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const session = await getSession()
  if (!session) return { ok: false, error: 'You must be signed in.' }

  const parsed = newGuestSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }

  const d = parsed.data
  try {
    const guest = await createGuest({
      ...d,
      whatsapp: d.whatsapp || null,
      nationality: d.nationality || null,
      age: d.age ?? null,
      nightly_rate: d.nightly_rate ?? null,
      notes: d.notes || null,
    })
    revalidatePath('/guests')
    revalidatePath('/dashboard')
    return { ok: true, id: guest.id }
  } catch {
    return { ok: false, error: 'Could not create guest. Please try again.' }
  }
}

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
    check_in_time?: string | null
    check_out_time?: string | null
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
