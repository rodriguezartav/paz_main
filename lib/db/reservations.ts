import { createClient } from '@/lib/supabase/server'
import type { RoomReservation } from '@/lib/types'

const RESERVATION_SELECT = `
  id, room_id, arrival_date, departure_date, nightly_rate, total_cost, status, notes, created_at, updated_at,
  room:rooms(id, name, room_type, building:buildings(id, name)),
  room_reservation_guests(guest:guests(id, name, email, diet, gender, status)),
  room_reservation_meal_plans(template:daily_menu_templates(id, name)),
  room_reservation_activities(activity:scheduled_activities(id, title, date, start_time)),
  guest_bills(id, guest_id, total, amount_due, status)
`

type Row = Record<string, unknown> & {
  room_reservation_guests: { guest: RoomReservation['guests'][number] | null }[]
  room_reservation_meal_plans: { template: RoomReservation['meal_plans'][number] | null }[]
  room_reservation_activities: { activity: RoomReservation['activities'][number] | null }[]
  guest_bills: RoomReservation['bills']
}

function mapReservation(row: Row): RoomReservation {
  const { room_reservation_guests, room_reservation_meal_plans, room_reservation_activities, guest_bills, ...rest } = row
  return {
    ...(rest as unknown as RoomReservation),
    nightly_rate: Number(rest.nightly_rate),
    total_cost: Number(rest.total_cost),
    guests: room_reservation_guests.flatMap((g) => (g.guest ? [g.guest] : [])).sort((a, b) => a.name.localeCompare(b.name)),
    meal_plans: room_reservation_meal_plans.flatMap((m) => (m.template ? [m.template] : [])),
    activities: room_reservation_activities
      .flatMap((a) => (a.activity ? [a.activity] : []))
      .sort((a, b) => `${a.date}${a.start_time ?? ''}`.localeCompare(`${b.date}${b.start_time ?? ''}`)),
    bills: (guest_bills ?? []).map((b) => ({ ...b, total: Number(b.total), amount_due: Number(b.amount_due) })),
  }
}

export async function getRoomReservations(): Promise<RoomReservation[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('room_reservations')
    .select(RESERVATION_SELECT)
    .order('arrival_date', { ascending: false })

  if (error) throw error
  return (data as unknown as Row[]).map(mapReservation)
}

export async function findOverlappingReservation(roomId: string, arrival: string, departure: string, excludeId?: string) {
  const supabase = await createClient()
  let query = supabase
    .from('room_reservations')
    .select('id')
    .eq('room_id', roomId)
    .eq('status', 'confirmed')
    .lt('arrival_date', departure)
    .gt('departure_date', arrival)
    .limit(1)
  if (excludeId) query = query.neq('id', excludeId)

  const { data, error } = await query
  if (error) throw error
  return data?.[0] ?? null
}
