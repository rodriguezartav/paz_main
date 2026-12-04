'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import type { ReservationProduct, RoomReservation } from '@/lib/types'
import { PlanPicker, type PlanChoice } from './plan-picker'

interface AddPlanFormProps {
  reservation: RoomReservation
  products: ReservationProduct[]
  disabled?: boolean
  onSubmit: (input: { product_id: string; unit_price: number; guest_ids: string[] }, done: () => void) => void
}

export function AddPlanForm({ reservation, products, disabled, onSubmit }: AddPlanFormProps) {
  const [choice, setChoice] = useState<PlanChoice | null>(null)
  const [guestIds, setGuestIds] = useState<string[]>(reservation.guests.map((g) => g.id))

  const active = products.filter((p) => p.is_active)
  const meal = active.filter((p) => p.category === 'meal_plan')
  const activity = active.filter((p) => p.category === 'activity_plan')

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!choice || guestIds.length === 0) return
    onSubmit({ product_id: choice.product_id, unit_price: Number(choice.price) || 0, guest_ids: guestIds }, () =>
      setChoice(null)
    )
  }

  if (reservation.guests.length === 0) {
    return <p className="text-sm text-muted-foreground">Add a guest before adding plans.</p>
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 rounded-md border border-border p-3">
      <PlanPicker
        id={`add-plan-${reservation.id}`}
        label="Add a plan"
        products={[...meal, ...activity]}
        value={choice}
        onChange={setChoice}
        allowNone={false}
        disabled={disabled}
      />

      {choice && (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">Bill to</legend>
          {reservation.guests.map((g) => {
            const id = `add-plan-guest-${reservation.id}-${g.id}`
            const checked = guestIds.includes(g.id)
            return (
              <div key={g.id} className="flex items-center gap-2">
                <Checkbox
                  id={id}
                  checked={checked}
                  disabled={disabled}
                  onCheckedChange={(v) =>
                    setGuestIds((prev) => (v ? [...prev, g.id] : prev.filter((x) => x !== g.id)))
                  }
                />
                <label htmlFor={id} className="text-sm">
                  {g.name}
                </label>
              </div>
            )
          })}
        </fieldset>
      )}

      <Button type="submit" size="sm" className="self-start" disabled={disabled || !choice || guestIds.length === 0}>
        <Plus className="mr-1.5 h-4 w-4" />
        Add plan
      </Button>
    </form>
  )
}
