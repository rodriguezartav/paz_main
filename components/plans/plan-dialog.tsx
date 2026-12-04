'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { ReservationProduct, ReservationProductCategory, ReservationProductPriceUnit } from '@/lib/types'
import { createPlanAction, updatePlanAction } from '@/app/(operations)/plans/actions'

interface PlanDialogProps {
  plan: ReservationProduct | null
  category: ReservationProductCategory
  onClose: () => void
  onSaved: () => void
}

export function PlanDialog({ plan, category, onClose, onSaved }: PlanDialogProps) {
  const [name, setName] = useState(plan?.name ?? '')
  const [englishName, setEnglishName] = useState(plan?.english_name ?? '')
  const [description, setDescription] = useState(plan?.description ?? '')
  const [price, setPrice] = useState(plan ? String(plan.default_price) : '')
  const [priceUnit, setPriceUnit] = useState<ReservationProductPriceUnit>(plan?.price_unit ?? 'per_night')
  const [isActive, setIsActive] = useState(plan?.is_active ?? true)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const label = category === 'meal_plan' ? 'meal plan' : 'activity plan'

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)
    const input = {
      category,
      name,
      english_name: englishName.trim() || null,
      description: description.trim() || null,
      default_price: Number(price) || 0,
      price_unit: priceUnit,
      is_active: isActive,
    }
    startTransition(async () => {
      const res = plan ? await updatePlanAction(plan.id, input) : await createPlanAction(input)
      if (res.ok) onSaved()
      else setError(res.error)
    })
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{plan ? `Edit ${plan.name}` : `New ${label}`}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="plan-name">Name</Label>
              <Input id="plan-name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="plan-english-name">English name</Label>
              <Input
                id="plan-english-name"
                value={englishName}
                onChange={(e) => setEnglishName(e.target.value)}
                maxLength={120}
                placeholder="Optional"
              />
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="plan-description">Description</Label>
            <Textarea
              id="plan-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={500}
              rows={2}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="plan-price">Default price (USD)</Label>
              <Input
                id="plan-price"
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                required
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="plan-unit">Charged</Label>
              <Select value={priceUnit} onValueChange={(v) => setPriceUnit(v as ReservationProductPriceUnit)}>
                <SelectTrigger id="plan-unit">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="per_night">Per night</SelectItem>
                  <SelectItem value="per_stay">Per stay</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex items-center justify-between gap-4 rounded-md border border-border p-3">
            <div className="flex flex-col gap-0.5">
              <Label htmlFor="plan-active">Available for new reservations</Label>
              <span className="text-xs text-muted-foreground">Inactive plans stay on existing bills.</span>
            </div>
            <Switch id="plan-active" checked={isActive} onCheckedChange={setIsActive} />
          </div>

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending || !name.trim() || price === ''}>
              {isPending ? 'Saving...' : 'Save'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
