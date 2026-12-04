'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Edit, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import type { ReservationProduct, ReservationProductCategory } from '@/lib/types'
import { deletePlanAction } from '@/app/(operations)/plans/actions'
import { PlanDialog } from './plan-dialog'

const SECTIONS: { category: ReservationProductCategory; title: string; description: string }[] = [
  { category: 'meal_plan', title: 'Meal plans', description: 'Full board, half board, breakfast only, and so on.' },
  { category: 'activity_plan', title: 'Activity plans', description: 'Guided plans such as surf, wellness, or both.' },
]

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

type DialogState = { mode: 'create'; category: ReservationProductCategory } | { mode: 'edit'; plan: ReservationProduct }

export function PlansPageClient({ products }: { products: ReservationProduct[] }) {
  const router = useRouter()
  const [dialog, setDialog] = useState<DialogState | null>(null)
  const [deleting, setDeleting] = useState<ReservationProduct | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const confirmDelete = () => {
    if (!deleting) return
    startTransition(async () => {
      const res = await deletePlanAction(deleting.id)
      if (!res.ok) setError(res.error)
      setDeleting(null)
      router.refresh()
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-2xl font-semibold text-foreground">Meal &amp; activity plans</h1>
        <p className="text-sm text-muted-foreground">
          Billable plans you can add to a reservation. Prices here are defaults and can be overridden per reservation.
        </p>
      </header>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      {SECTIONS.map((section) => {
        const items = products.filter((p) => p.category === section.category)
        return (
          <Card key={section.category}>
            <CardHeader className="flex flex-row items-start justify-between gap-4">
              <div className="flex flex-col gap-1">
                <CardTitle className="text-lg">{section.title}</CardTitle>
                <CardDescription>{section.description}</CardDescription>
              </div>
              <Button size="sm" onClick={() => setDialog({ mode: 'create', category: section.category })}>
                <Plus className="mr-1.5 h-4 w-4" />
                Add plan
              </Button>
            </CardHeader>
            <CardContent>
              {items.length === 0 ? (
                <p className="text-sm text-muted-foreground">No plans yet.</p>
              ) : (
                <ul className="flex flex-col divide-y divide-border rounded-md border border-border">
                  {items.map((plan) => (
                    <li key={plan.id} className="flex items-center justify-between gap-4 p-3">
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{plan.name}</span>
                          {plan.english_name && (
                            <span className="text-sm text-muted-foreground">{plan.english_name}</span>
                          )}
                          {!plan.is_active && <Badge variant="outline">Inactive</Badge>}
                        </div>
                        {plan.description && (
                          <span className="truncate text-sm text-muted-foreground">{plan.description}</span>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <span className="text-sm tabular-nums">
                          {money.format(plan.default_price)}
                          <span className="text-muted-foreground">
                            {plan.price_unit === 'per_night' ? ' / night' : ' / stay'}
                          </span>
                        </span>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDialog({ mode: 'edit', plan })}
                          aria-label={`Edit ${plan.name}`}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setDeleting(plan)}
                          aria-label={`Delete ${plan.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        )
      })}

      {dialog && (
        <PlanDialog
          key={dialog.mode === 'edit' ? dialog.plan.id : `new-${dialog.category}`}
          plan={dialog.mode === 'edit' ? dialog.plan : null}
          category={dialog.mode === 'edit' ? dialog.plan.category : dialog.category}
          onClose={() => setDialog(null)}
          onSaved={() => {
            setDialog(null)
            router.refresh()
          }}
        />
      )}

      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleting?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Reservations that already include this plan keep their billed name and price. To hide it from new
              reservations without deleting it, edit it and mark it inactive instead.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} disabled={isPending}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
