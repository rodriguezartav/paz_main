'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CheckCircle2, Trash2, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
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
import { DietBadge } from './diet-badge'
import { StatusBadge } from './status-badge'
import { PaymentStatusBadge } from './payment-status-badge'
import type { Guest, Payment } from '@/lib/types'
import { calculateNights } from '@/lib/utils/date'
import { deleteGuestAction } from '@/app/(operations)/guests/actions'

interface GuestListProps {
  guestsWithPayments: { guest: Guest; payment: Payment | null }[]
}

function formatDate(dateString: string): string {
  return new Date(`${dateString}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
}

export function GuestList({ guestsWithPayments }: GuestListProps) {
  if (guestsWithPayments.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-border px-6 py-12 text-center text-sm text-muted-foreground">
        No guests yet.
      </p>
    )
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Guest</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Stay</TableHead>
            <TableHead className="hidden lg:table-cell">Room</TableHead>
            <TableHead className="hidden md:table-cell">Diet</TableHead>
            <TableHead className="hidden lg:table-cell">Payment</TableHead>
            <TableHead className="hidden md:table-cell">Check-in</TableHead>
            <TableHead>
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {guestsWithPayments.map(({ guest, payment }) => (
            <GuestRow key={guest.id} guest={guest} payment={payment} />
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function GuestRow({ guest, payment }: { guest: Guest; payment: Payment | null }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const nights = calculateNights(guest.arrival_date, guest.departure_date)
  const currency = payment?.currency === 'CRC' ? '₡' : '$'

  const handleDelete = () => {
    startTransition(async () => {
      await deleteGuestAction(guest.id)
      setShowDeleteDialog(false)
      router.refresh()
    })
  }

  return (
    <TableRow>
      <TableCell>
        <Link href={`/guests/${guest.id}`} className="block font-medium text-foreground hover:underline">
          {guest.name}
        </Link>
        <span className="block text-xs text-muted-foreground">
          {[guest.nationality, guest.gender === 'female' ? 'F' : 'M', guest.age].filter(Boolean).join(' · ')}
        </span>
      </TableCell>
      <TableCell>
        <StatusBadge status={guest.status} />
      </TableCell>
      <TableCell className="whitespace-nowrap">
        <span className="block">
          {formatDate(guest.arrival_date)} to {formatDate(guest.departure_date)}
        </span>
        <span className="block text-xs text-muted-foreground">{nights} nights</span>
      </TableCell>
      <TableCell className="hidden lg:table-cell text-muted-foreground">
        {guest.room ? `${guest.room}${guest.bed ? ` / Bed ${guest.bed}` : ''}` : 'Unassigned'}
      </TableCell>
      <TableCell className="hidden md:table-cell">
        <DietBadge diet={guest.diet} />
      </TableCell>
      <TableCell className="hidden lg:table-cell">
        {payment ? (
          <div className="flex flex-col items-start gap-1">
            <PaymentStatusBadge status={payment.status} />
            <span className="text-xs tabular-nums text-muted-foreground">
              {currency}
              {payment.amount_paid.toLocaleString()} / {currency}
              {payment.total_amount.toLocaleString()}
            </span>
          </div>
        ) : (
          <span className="text-muted-foreground">None</span>
        )}
      </TableCell>
      <TableCell className="hidden md:table-cell">
        {guest.check_in_completed ? (
          <span className="flex items-center gap-1.5 text-sm text-paz-green">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Done
          </span>
        ) : (
          <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <XCircle className="h-4 w-4" aria-hidden="true" />
            Pending
          </span>
        )}
      </TableCell>
      <TableCell className="text-right">
        <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
          <AlertDialogTrigger asChild>
            <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" aria-label={`Delete ${guest.name}`}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Guest</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete {guest.name}? This will also delete their payment records and bed
                assignments. This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDelete}
                disabled={isPending}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {isPending ? 'Deleting...' : 'Delete'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </TableCell>
    </TableRow>
  )
}
