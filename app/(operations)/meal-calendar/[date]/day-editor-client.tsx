'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ArrowLeft, ChevronLeft, ChevronRight, Printer, RefreshCw } from 'lucide-react'
import type { DailyMealPlan, DailyMealPlanMeal, DayMealHeadcounts, MealType, Recipe } from '@/lib/types'
import { MEAL_TYPES } from '@/lib/types'
import { addDays, formatLongDate } from '@/lib/meal-dates'
import { MealSlotCard } from '@/components/meals/meal-slot-card'
import { AddRecipeDialog } from '@/components/meals/add-recipe-dialog'
import {
  addRecipeToDayMealAction,
  assignTemplateAction,
  refreshHeadcountsAction,
  removeRecipeFromDayMealAction,
  updateHeadcountsAction,
} from '../actions'

interface DayEditorClientProps {
  date: string
  plan: DailyMealPlan | null
  recipes: Recipe[]
  templates: { id: string; name: string }[]
  guestCounts: DayMealHeadcounts | undefined
}

const CUSTOM_VALUE = '__custom__'
const COUNT_FIELDS = [
  { key: 'headcount_eats_all', label: 'Eats all' },
  { key: 'headcount_vegetarian', label: 'Veg' },
  { key: 'headcount_vegan', label: 'Vegan' },
] as const

export function DayEditorClient({ date, plan: initialPlan, recipes, templates, guestCounts }: DayEditorClientProps) {
  const router = useRouter()
  const [plan, setPlan] = useState(initialPlan)
  const [templateChoice, setTemplateChoice] = useState('')
  const [addingTo, setAddingTo] = useState<DailyMealPlanMeal | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const patchMeal = (mealId: string, fn: (m: DailyMealPlanMeal) => DailyMealPlanMeal) =>
    setPlan(prev => (prev ? { ...prev, meals: prev.meals?.map(m => (m.id === mealId ? fn(m) : m)) } : prev))

  const assign = () => {
    if (!templateChoice) return
    startTransition(async () => {
      const result = await assignTemplateAction([date], templateChoice === CUSTOM_VALUE ? null : templateChoice)
      if (result.success) router.refresh()
      else setError(result.error)
    })
  }

  const syncCounts = () => {
    startTransition(async () => {
      const result = await refreshHeadcountsAction(date, date)
      if (result.success) router.refresh()
      else setError(result.error)
    })
  }

  const changeCount = (meal: DailyMealPlanMeal, key: (typeof COUNT_FIELDS)[number]['key'], raw: string) => {
    const value = Math.max(0, Math.min(500, Math.floor(Number(raw) || 0)))
    const next = {
      headcount_eats_all: meal.headcount_eats_all,
      headcount_vegetarian: meal.headcount_vegetarian,
      headcount_vegan: meal.headcount_vegan,
      [key]: value,
    }
    patchMeal(meal.id, m => ({ ...m, ...next }))
    startTransition(async () => {
      const result = await updateHeadcountsAction(meal.id, date, next)
      if (!result.success) setError(result.error)
    })
  }

  const confirmAdd = (recipeId: string, role: string, target: string) => {
    if (!addingTo) return
    const meal = addingTo
    startTransition(async () => {
      const result = await addRecipeToDayMealAction(meal.id, date, recipeId, role, target)
      if (result.success) {
        patchMeal(meal.id, m => ({ ...m, recipes: [...(m.recipes || []), result.recipe] }))
        setAddingTo(null)
      } else setError(result.error)
    })
  }

  const removeRecipe = (mealId: string, assignmentId: string) => {
    startTransition(async () => {
      const result = await removeRecipeFromDayMealAction(assignmentId, date)
      if (result.success) patchMeal(mealId, m => ({ ...m, recipes: m.recipes?.filter(r => r.id !== assignmentId) }))
      else setError(result.error)
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" asChild>
            <Link href={`/meal-calendar?month=${date.slice(0, 7)}`} aria-label="Back to calendar">
              <ArrowLeft className="h-5 w-5" />
            </Link>
          </Button>
          <div className="flex flex-col">
            <h1 className="text-balance text-2xl font-bold text-foreground">{formatLongDate(date)}</h1>
            <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              {plan ? (
                <Badge variant="secondary">{plan.template?.name ?? 'Custom day'}</Badge>
              ) : (
                <span>No plan assigned</span>
              )}
              <span>{guestCounts?.guests ?? 0} guests on site</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" asChild>
            <Link href={`/meal-calendar/${addDays(date, -1)}`} aria-label="Previous day">
              <ChevronLeft className="h-4 w-4" />
            </Link>
          </Button>
          <Button variant="outline" size="icon" asChild>
            <Link href={`/meal-calendar/${addDays(date, 1)}`} aria-label="Next day">
              <ChevronRight className="h-4 w-4" />
            </Link>
          </Button>
          {plan && (
            <Button variant="outline" asChild>
              <Link href={`/meal-calendar/print?start=${date}&end=${date}`}>
                <Printer className="mr-2 h-4 w-4" />
                Print
              </Link>
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-lg border bg-card p-4 sm:flex-row sm:items-end">
        <div className="flex flex-1 flex-col gap-2">
          <Label htmlFor="day-template">{plan ? 'Replace with another daily plan' : 'Assign a daily plan'}</Label>
          <Select value={templateChoice} onValueChange={setTemplateChoice}>
            <SelectTrigger id="day-template">
              <SelectValue placeholder="Choose a daily plan" />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              {templates.map(t => (
                <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
              ))}
              <SelectItem value={CUSTOM_VALUE}>Custom (empty day)</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button onClick={assign} disabled={isPending || !templateChoice}>
          {plan ? 'Replace' : 'Assign'}
        </Button>
        {plan && (
          <Button variant="outline" onClick={syncCounts} disabled={isPending}>
            <RefreshCw className="mr-2 h-4 w-4" />
            Sync headcounts
          </Button>
        )}
      </div>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      {plan ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {MEAL_TYPES.map(type => {
            const meal = plan.meals?.find(m => m.meal_type === type)
            if (!meal) return null
            const total = meal.headcount_eats_all + meal.headcount_vegetarian + meal.headcount_vegan
            const fromStays = guestCounts?.[type].total
            return (
              <MealSlotCard
                key={type}
                mealType={type}
                recipes={meal.recipes || []}
                disabled={isPending}
                onAddRecipe={() => setAddingTo(meal)}
                onRemoveRecipe={id => removeRecipe(meal.id, id)}
                headerAction={<span className="text-sm font-semibold tabular-nums">{total} people</span>}
              >
                <fieldset className="flex flex-col gap-2">
                  <legend className="sr-only">{type} headcount</legend>
                  <div className="grid grid-cols-3 gap-2">
                    {COUNT_FIELDS.map(f => (
                      <div key={f.key} className="flex flex-col gap-1">
                        <Label htmlFor={`${meal.id}-${f.key}`} className="text-xs text-muted-foreground">{f.label}</Label>
                        <Input
                          id={`${meal.id}-${f.key}`}
                          type="number"
                          min={0}
                          max={500}
                          value={meal[f.key]}
                          onChange={e => changeCount(meal, f.key, e.target.value)}
                          className="h-8 tabular-nums"
                        />
                      </div>
                    ))}
                  </div>
                  {fromStays !== undefined && fromStays !== total && (
                    <p className="text-xs text-muted-foreground">Guest stays show {fromStays} for this meal.</p>
                  )}
                </fieldset>
              </MealSlotCard>
            )
          })}
        </div>
      ) : (
        <div className="rounded-lg border border-dashed py-12 text-center text-muted-foreground">
          Assign a daily plan above to set the menu for this day.
        </div>
      )}

      <AddRecipeDialog
        open={!!addingTo}
        mealType={addingTo?.meal_type ?? null}
        recipes={recipes}
        pending={isPending}
        onOpenChange={open => !open && setAddingTo(null)}
        onConfirm={confirmAdd}
      />
    </div>
  )
}
