import { createClient } from '@/lib/supabase/server'
import type { ReservationProduct, RoomReservation, RoomReservationItem } from '@/lib/types'

const RESERVATION_SELECT = `
  id, room_id, arrival_date, departure_date, nightly_rate, total_cost, status, notes, created_at, updated_at,
  room:rooms(id, name, room_type, building:buildings(id, name)),
  room_reservation_guests(guest:guests(id, name, email, diet, gender, status)),
  room_reservation_items(id, reservation_id, guest_id, product_id, category, name, unit_price, quantity, total, bill_id, created_at),
  guest_bills(id, guest_id, total, amount_due, status)
`

type Row = Record<string, unknown> & {
  room_reservation_guests: { guest: RoomReservation['guests'][number] | null }[]
  room_reservation_items: (RoomReservationItem & { created_at: string })[]
  guest_bills: RoomReservation['bills']
}

function mapReservation(row: Row): RoomReservation {
  const { room_reservation_guests, room_reservation_items, guest_bills, ...rest } = row
  return {
    ...(rest as unknown as RoomReservation),
    nightly_rate: Number(rest.nightly_rate),
    total_cost: Number(rest.total_cost),
    guests: room_reservation_guests.flatMap((g) => (g.guest ? [g.guest] : [])).sort((a, b) => a.name.localeCompare(b.name)),
    items: (room_reservation_items ?? [])
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map(({ created_at: _createdAt, ...i }) => ({
        ...i,
        unit_price: Number(i.unit_price),
        total: Number(i.total),
      })),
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

export async function listRoomReservations(filters: { from?: string; to?: string; status?: string }) {
  const supabase = await createClient()
  let query = supabase
    .from('room_reservations')
    .select(RESERVATION_SELECT)
    .order('arrival_date', { ascending: true })
    .limit(500)
  if (filters.from) query = query.gte('departure_date', filters.from)
  if (filters.to) query = query.lte('arrival_date', filters.to)
  if (filters.status) query = query.eq('status', filters.status)

  const { data, error } = await query
  if (error) throw error
  return (data as unknown as Row[]).map(mapReservation)
}

export async function getRoomReservationById(id: string): Promise<RoomReservation | null> {
  const supabase = await createClient()
  const { data, error } = await supabase.from('room_reservations').select(RESERVATION_SELECT).eq('id', id).maybeSingle()
  if (error) throw error
  return data ? mapReservation(data as unknown as Row) : null
}

export async function getReservationProducts(): Promise<ReservationProduct[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('reservation_products')
    .select('id, category, code, name, english_name, description, default_price, price_unit, is_active, sort_order')
    .order('category')
    .order('sort_order')

  if (error) throw error
  return (data ?? []).map((p) => ({ ...p, default_price: Number(p.default_price) })) as ReservationProduct[]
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
