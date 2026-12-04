'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { cn } from '@/lib/utils'
import type { RecipeType } from '@/lib/types'
import { setRecipeTypeAction } from '@/app/(operations)/recipes/actions'

const OPTIONS = [
  { value: 'main', label: 'Main' },
  { value: 'side', label: 'Side' },
] as const

interface RecipeTypeToggleProps {
  recipeId: string
  type: RecipeType | null
  className?: string
}

export function RecipeTypeToggle({ recipeId, type, className }: RecipeTypeToggleProps) {
  const router = useRouter()
  const [current, setCurrent] = useState<RecipeType | null>(type)
  const [isPending, startTransition] = useTransition()

  const select = (value: 'main' | 'side') => {
    if (value === current) return
    const previous = current
    setCurrent(value)
    startTransition(async () => {
      try {
        await setRecipeTypeAction(recipeId, value)
        router.refresh()
      } catch (error) {
        console.error('Failed to update recipe type:', error)
        setCurrent(previous)
      }
    })
  }

  return (
    <div
      role="radiogroup"
      aria-label="Recipe type"
      className={cn(
        'inline-flex items-center rounded-md border border-border bg-muted/40 p-0.5',
        isPending && 'opacity-70',
        className,
      )}
    >
      {OPTIONS.map((option) => {
        const active = current === option.value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={isPending}
            onClick={() => select(option.value)}
            className={cn(
              'rounded px-3 py-1 text-xs font-medium transition-colors',
              active
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
