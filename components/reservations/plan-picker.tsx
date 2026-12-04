'use client'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { ReservationProduct } from '@/lib/types'
import { formatMoney, priceUnitLabel } from './types'

export interface PlanChoice {
  product_id: string
  price: string
}

const NONE = 'none'

interface PlanPickerProps {
  id: string
  label: string
  products: ReservationProduct[]
  value: PlanChoice | null
  onChange: (value: PlanChoice | null) => void
  allowNone?: boolean
  disabled?: boolean
}

export function PlanPicker({ id, label, products, value, onChange, allowNone = true, disabled }: PlanPickerProps) {
  const selected = products.find((p) => p.id === value?.product_id)
  const defaultPrice = selected?.default_price ?? 0
  const overridden = !!selected && value?.price !== '' && Number(value?.price) !== defaultPrice

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-product`}>{label}</Label>
        <Select
          value={value?.product_id ?? NONE}
          disabled={disabled}
          onValueChange={(v) => {
            if (v === NONE) return onChange(null)
            const p = products.find((x) => x.id === v)
            onChange({ product_id: v, price: String(p?.default_price ?? 0) })
          }}
        >
          <SelectTrigger id={`${id}-product`} className="w-full">
            <SelectValue placeholder="Choose a plan" />
          </SelectTrigger>
          <SelectContent>
            {allowNone && <SelectItem value={NONE}>None</SelectItem>}
            {products.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name} · {formatMoney(p.default_price)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {selected && value && (
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-price`}>
            Price <span className="font-normal text-muted-foreground">({priceUnitLabel(selected.price_unit)})</span>
          </Label>
          <div className="flex items-center gap-2">
            <Input
              id={`${id}-price`}
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              required
              disabled={disabled}
              value={value.price}
              onChange={(e) => onChange({ ...value, price: e.target.value })}
            />
            {overridden && (
              <button
                type="button"
                className="shrink-0 text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                onClick={() => onChange({ ...value, price: String(defaultPrice) })}
              >
                Reset to {formatMoney(defaultPrice)}
              </button>
            )}
          </div>
          {overridden && <p className="text-xs text-muted-foreground">Price overridden for this reservation only.</p>}
        </div>
      )}
    </div>
  )
}
