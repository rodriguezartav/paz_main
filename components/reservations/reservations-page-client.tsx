'use client'

import { useState } from 'react'
import { BedDouble } from 'lucide-react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { nightsBetween } from '@/lib/reservations/split'
import type { RoomReservation } from '@/lib/types'
import { NewReservationDialog } from './new-reservation-dialog'
import { ReservationSheet } from './reservation-sheet'
import { formatMoney, formatShortDate, type ReservationOptions } from './types'

interface ReservationsPageClientProps {
  reservations: RoomReservation[]
  options: ReservationOptions
}

export function ReservationsPageClient({ reservations, options }: ReservationsPageClientProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = reservations.find((r) => r.id === selectedId) ?? null

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Room reservations</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Rooms booked for guests, with their meal plans, activities, and split room bills.
          </p>
        </div>
        <NewReservationDialog options={options} />
      </header>

      {reservations.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border px-6 py-16 text-center">
          <BedDouble className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
          <p className="font-medium text-foreground">No reservations yet</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Create a reservation to book a room and split its cost between the guests staying in it.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Room</TableHead>
                <TableHead>Dates</TableHead>
                <TableHead>Guests</TableHead>
                <TableHead className="hidden md:table-cell">Meal plans</TableHead>
                <TableHead className="hidden md:table-cell">Activities</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reservations.map((r) => (
                <TableRow
                  key={r.id}
                  className="cursor-pointer"
                  onClick={() => setSelectedId(r.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      setSelectedId(r.id)
                    }
                  }}
                  tabIndex={0}
                  aria-label={`Open reservation for ${r.room?.name ?? 'room'}`}
                >
                  <TableCell>
                    <span className="block font-medium">{r.room?.name ?? 'Unknown room'}</span>
                    <span className="block text-xs capitalize text-muted-foreground">
                      {r.room?.building?.name ? `${r.room.building.name} · ` : ''}
                      {r.room?.room_type}
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    <span className="block">
                      {formatShortDate(r.arrival_date)} to {formatShortDate(r.departure_date)}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {nightsBetween(r.arrival_date, r.departure_date)} nights
                    </span>
                  </TableCell>
                  <TableCell className="max-w-56">
                    <span className="block truncate">{r.guests.map((g) => g.name).join(', ') || 'None'}</span>
                  </TableCell>
                  <TableCell className="hidden max-w-48 md:table-cell">
                    <span className="block truncate text-muted-foreground">
                      {r.meal_plans.map((m) => m.name).join(', ') || 'None'}
                    </span>
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-muted-foreground">{r.activities.length}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    <span className="block">{formatMoney(r.total_cost)}</span>
                    {r.guests.length > 1 && (
                      <span className="block text-xs text-muted-foreground">split {r.guests.length} ways</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <ReservationSheet reservation={selected} options={options} onOpenChange={(open) => !open && setSelectedId(null)} />
    </div>
  )
}
