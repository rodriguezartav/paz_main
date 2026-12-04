'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Minus, Plus, RotateCcw, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { DietHeadcount } from '@/lib/types'
import { updateHeadcountsAction } from '@/app/(operations)/meal-calendar/actions'

export interface MealCounts {
  headcount_eats_all: number
  headcount_vegetarian: number
  headcount_vegan: number
}

const FIELDS = [
  { key: 'headcount_eats_all', label: 'Eats all', stayKey: 'eats_all' },
  { key: 'headcount_vegetarian', label: 'Vegetarian', stayKey: 'vegetarian' },
  { key: 'headcount_vegan', label: 'Vegan', stayKey: 'vegan' },
] as const

const MAX = 500
const SAVE_DELAY_MS = 500

interface MealHeadcountEditorProps {
  mealId: string
  date: string
  label: string
  icon: LucideIcon
  initial: MealCounts
  fromStays?: DietHeadcount
}

export function MealHeadcountEditor({ mealId, date, label, icon: Icon, initial, fromStays }: MealHeadcountEditorProps) {
  const router = useRouter()
  const [counts, setCounts] = useState<MealCounts>({
    headcount_eats_all: initial.headcount_eats_all,
    headcount_vegetarian: initial.headcount_vegetarian,
    headcount_vegan: initial.headcount_vegan,
  })
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  const total = counts.headcount_eats_all + counts.headcount_vegetarian + counts.headcount_vegan
  const staysDiffer =
    !!fromStays &&
    (fromStays.eats_all !== counts.headcount_eats_all ||
      fromStays.vegetarian !== counts.headcount_vegetarian ||
      fromStays.vegan !== counts.headcount_vegan)

  const commit = (next: MealCounts) => {
    setCounts(next)
    setStatus('saving')
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(async () => {
      const result = await updateHeadcountsAction(mealId, date, next)
      if (result.success) {
        setStatus('saved')
        router.refresh()
      } else {
        setStatus('error')
      }
    }, SAVE_DELAY_MS)
  }

  const setField = (key: keyof MealCounts, value: number) => {
    const clamped = Math.max(0, Math.min(MAX, Math.floor(Number.isFinite(value) ? value : 0)))
    if (clamped === counts[key]) return
    commit({ ...counts, [key]: clamped })
  }

  const resetToStays = () => {
    if (!fromStays) return
    commit({
      headcount_eats_all: fromStays.eats_all,
      headcount_vegetarian: fromStays.vegetarian,
      headcount_vegan: fromStays.vegan,
    })
  }

  return (
    <fieldset className="flex flex-col gap-2 rounded-md border bg-muted/30 p-3">
      <legend className="sr-only">{label} headcount</legend>
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-sm font-medium">
          <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
          {label}
        </span>
        <span className="flex items-baseline gap-1">
          <span className="text-lg font-semibold tabular-nums">{total}</span>
          <span className="text-xs text-muted-foreground">people</span>
        </span>
      </div>

      <div className="flex flex-col gap-1.5">
        {FIELDS.map(f => {
          const value = counts[f.key]
          const inputId = `${mealId}-${f.key}`
          return (
            <div key={f.key} className="flex items-center justify-between gap-2">
              <label htmlFor={inputId} className="text-xs text-muted-foreground">
                {f.label}
              </label>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => setField(f.key, value - 1)}
                  disabled={value <= 0}
                  aria-label={`Decrease ${label.toLowerCase()} ${f.label.toLowerCase()}`}
                >
                  <Minus className="h-3 w-3" />
                </Button>
                <input
                  id={inputId}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={MAX}
                  value={value}
                  onFocus={e => e.target.select()}
                  onChange={e => setField(f.key, Number(e.target.value))}
                  className="h-7 w-12 rounded-md border bg-background text-center text-sm font-medium tabular-nums [appearance:textfield] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => setField(f.key, value + 1)}
                  disabled={value >= MAX}
                  aria-label={`Increase ${label.toLowerCase()} ${f.label.toLowerCase()}`}
                >
                  <Plus className="h-3 w-3" />
                </Button>
              </div>
            </div>
          )
        })}
      </div>

      <div className="flex min-h-6 items-center justify-between gap-2 text-xs">
        <span
          role="status"
          className={cn('text-muted-foreground', status === 'error' && 'text-destructive')}
        >
          {status === 'saving' && 'Saving...'}
          {status === 'saved' && 'Saved'}
          {status === 'error' && 'Could not save'}
        </span>
        {staysDiffer && fromStays && (
          <Button type="button" variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={resetToStays}>
            <RotateCcw className="mr-1 h-3 w-3" />
            Use stays ({fromStays.total})
          </Button>
        )}
      </div>
    </fieldset>
  )
}
