'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Loader2, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import {
  addGuestToReservationAction,
  addReservationItemAction,
  deleteRoomReservationAction,
  removeGuestFromReservationAction,
  removeReservationItemAction,
} from '@/app/(operations)/reservations/actions'
import { nightsBetween } from '@/lib/reservations/split'
import type { RoomReservation } from '@/lib/types'
import { AddPlanForm } from './add-plan-form'
import { ChipPicker } from './chip-picker'
import { CATEGORY_LABEL, formatMoney, formatShortDate, type ReservationOptions } from './types'

interface ReservationSheetProps {
  reservation: RoomReservation | null
  options: ReservationOptions
  onOpenChange: (open: boolean) => void
}

export function ReservationSheet({ reservation, options, onOpenChange }: ReservationSheetProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const run = (fn: () => Promise<{ ok: true } | { ok: false; error: string }>, after?: () => void) => {
    setError(null)
    startTransition(async () => {
      const result = await fn()
      if (!result.ok) return setError(result.error)
      after?.()
      router.refresh()
    })
  }

  const r = reservation

  return (
    <Sheet open={!!r} onOpenChange={onOpenChange}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        {r && (
          <>
            <SheetHeader>
              <SheetTitle>{r.room?.name ?? 'Room'}</SheetTitle>
              <SheetDescription>
                {formatShortDate(r.arrival_date)} to {formatShortDate(r.departure_date)} ·{' '}
                {nightsBetween(r.arrival_date, r.departure_date)} nights · {formatMoney(r.nightly_rate)}/night ·{' '}
                {formatMoney(r.total_cost)} total
              </SheetDescription>
            </SheetHeader>

            <div className="flex flex-col gap-8 px-4 pb-6">
              <section aria-labelledby="sheet-guests" className="flex flex-col gap-3">
                <h3 id="sheet-guests" className="text-sm font-medium text-foreground">
                  Guests and bills
                </h3>
                {r.guests.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No guests in this room.</p>
                ) : (
                  <ul className="flex flex-col divide-y divide-border rounded-md border border-border">
                    {r.guests.map((g) => {
                      const guestBills = r.bills.filter((b) => b.guest_id === g.id)
                      const billTotal = guestBills.reduce((sum, b) => sum + b.total, 0)
                      const billDue = guestBills.reduce((sum, b) => sum + b.amount_due, 0)
                      return (
                        <li key={g.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                          <div className="min-w-0">
                            <Link href={`/guests/${g.id}`} className="block truncate text-sm font-medium hover:underline">
                              {g.name}
                            </Link>
                            <span className="block truncate text-xs text-muted-foreground">{g.email}</span>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            {guestBills.length > 0 ? (
                              <div className="text-right">
                                <span className="block text-sm tabular-nums">{formatMoney(billTotal)}</span>
                                <span className="block text-xs text-muted-foreground">
                                  {billDue > 0 ? `${formatMoney(billDue)} due` : 'Paid'} · {guestBills.length} bill
                                  {guestBills.length === 1 ? '' : 's'}
                                </span>
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">No bills</span>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              disabled={isPending}
                              onClick={() => run(() => removeGuestFromReservationAction(r.id, g.id))}
                              aria-label={`Remove ${g.name} from reservation`}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
                <ChipPicker
                  label="Add guest"
                  placeholder="Add a guest to this room"
                  emptyText="No more guests to add"
                  options={options.guests
                    .filter((g) => !r.guests.some((x) => x.id === g.id))
                    .map((g) => ({ id: g.id, label: `${g.name} (${g.email})` }))}
                  selected={[]}
                  onAdd={(id) => run(() => addGuestToReservationAction(r.id, id))}
                  onRemove={() => {}}
                  disabled={isPending}
                />
                <p className="text-xs text-muted-foreground">
                  The room cost is split when the reservation is created. Guests added later don&apos;t get a room bill
                  automatically, and existing bills aren&apos;t changed. Removing a guest removes their plans and unpaid
                  plan bills.
                </p>
              </section>

              <section aria-labelledby="sheet-plans" className="flex flex-col gap-3">
                <h3 id="sheet-plans" className="text-sm font-medium text-foreground">
                  Meal and activity plans
                </h3>
                {r.items.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No plans added yet.</p>
                ) : (
                  <ul className="flex flex-col divide-y divide-border rounded-md border border-border">
                    {r.items.map((item) => {
                      const guest = r.guests.find((g) => g.id === item.guest_id)
                      return (
                        <li key={item.id} className="flex items-center justify-between gap-3 px-3 py-2.5">
                          <div className="min-w-0">
                            <span className="block truncate text-sm font-medium">
                              {item.name}
                              <span className="ml-2 text-xs font-normal text-muted-foreground">{CATEGORY_LABEL[item.category]}</span>
                            </span>
                            <span className="block truncate text-xs text-muted-foreground">
                              {guest?.name ?? 'Guest'} · {item.quantity > 1 ? `${item.quantity} × ` : ''}
                              {formatMoney(item.unit_price)}
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="text-sm tabular-nums">{formatMoney(item.total)}</span>
                            <Button
                              variant="ghost"
                              size="icon"
                              disabled={isPending}
                              onClick={() => run(() => removeReservationItemAction(item.id))}
                              aria-label={`Remove ${item.name} for ${guest?.name ?? 'guest'}`}
                            >
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
                <AddPlanForm
                  key={`${r.id}-${r.guests.length}`}
                  reservation={r}
                  products={options.products}
                  disabled={isPending}
                  onSubmit={(input, done) => run(() => addReservationItemAction({ reservation_id: r.id, ...input }), done)}
                />
              </section>

              {r.notes && (
                <section aria-labelledby="sheet-notes" className="flex flex-col gap-2">
                  <h3 id="sheet-notes" className="text-sm font-medium text-foreground">
                    Notes
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{r.notes}</p>
                </section>
              )}

              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-between border-t border-border pt-4">
                {isPending ? (
                  <span className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Saving
                  </span>
                ) : (
                  <Badge variant="outline">{r.guests.length} guest{r.guests.length === 1 ? '' : 's'}</Badge>
                )}
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" disabled={isPending}>
                      <Trash2 className="mr-1.5 h-4 w-4" />
                      Delete reservation
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete this reservation?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Unpaid room bills from this reservation will be deleted. Bills that already have payments are kept.
                        Guests are not deleted.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        onClick={() => run(() => deleteRoomReservationAction(r.id), () => onOpenChange(false))}
                      >
                        Delete
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
