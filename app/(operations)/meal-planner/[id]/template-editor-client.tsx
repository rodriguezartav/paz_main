'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { autoPlanName } from '@/lib/meal-plan-name'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ArrowLeft, Check } from 'lucide-react'
import type { DailyMenuTemplate, DailyMenuTemplateMeal, MealType, Recipe } from '@/lib/types'
import { MEAL_TYPES } from '@/lib/types'
import { MealSlotCard } from '@/components/meals/meal-slot-card'
import { AddRecipeDialog } from '@/components/meals/add-recipe-dialog'
import { addRecipeToMealAction, removeRecipeFromMealAction, updateMealAction, updateTemplateAction } from '../actions'

interface TemplateEditorClientProps {
  template: DailyMenuTemplate
  recipes: Recipe[]
}

const PREP_OPTIONS = [
  { value: '0', label: 'Same day' },
  { value: '-1', label: '1 day before' },
  { value: '-2', label: '2 days before' },
]

export function TemplateEditorClient({ template: initial, recipes }: TemplateEditorClientProps) {
  const [template, setTemplate] = useState(initial)
  const [description, setDescription] = useState(initial.description ?? '')
  const [savedDescription, setSavedDescription] = useState(initial.description)
  const [saved, setSaved] = useState(false)
  const [addingTo, setAddingTo] = useState<DailyMenuTemplateMeal | null>(null)
  const [isPending, startTransition] = useTransition()

  const patchMeal = (mealId: string, fn: (m: DailyMenuTemplateMeal) => DailyMenuTemplateMeal) =>
    setTemplate(prev => ({ ...prev, meals: prev.meals?.map(m => (m.id === mealId ? fn(m) : m)) }))

  const saveDetails = () => {
    startTransition(async () => {
      const result = await updateTemplateAction(template.id, { description: description.trim() || null })
      if (result.success) {
        setSavedDescription(description.trim() || null)
        setSaved(true)
        setTimeout(() => setSaved(false), 2000)
      }
    })
  }

  const confirmAdd = (recipeId: string, role: string, target: string) => {
    if (!addingTo) return
    const meal = addingTo
    startTransition(async () => {
      const result = await addRecipeToMealAction(meal.id, recipeId, role, target)
      if (result.success) {
        patchMeal(meal.id, m => ({ ...m, recipes: [...(m.recipes || []), result.recipe] }))
        setAddingTo(null)
      }
    })
  }

  const removeRecipe = (mealId: string, assignmentId: string) => {
    startTransition(async () => {
      const result = await removeRecipeFromMealAction(assignmentId)
      if (result.success) {
        patchMeal(mealId, m => ({ ...m, recipes: m.recipes?.filter(r => r.id !== assignmentId) }))
      }
    })
  }

  const changePrep = (mealId: string, value: string) => {
    const offset = Number(value)
    patchMeal(mealId, m => ({ ...m, prep_day_offset: offset }))
    startTransition(async () => {
      await updateMealAction(mealId, { prep_day_offset: offset })
    })
  }

  const mealFor = (type: MealType) => template.meals?.find(m => m.meal_type === type)
  const name = autoPlanName(template.meals)
  const dirty = (description.trim() || null) !== savedDescription

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/meal-planner" aria-label="Back to daily plans">
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </Button>
        <div className="flex flex-col">
          <h1 className="text-balance text-2xl font-bold text-foreground">{name}</h1>
          <p className="text-sm text-muted-foreground">Named automatically from the brunch and dinner main dishes</p>
        </div>
      </div>

      <div className="grid gap-4 rounded-lg border bg-card p-4 md:grid-cols-[1fr_auto] md:items-end">
        <div className="flex flex-col gap-2">
          <Label htmlFor="tpl-desc">Description</Label>
          <Textarea id="tpl-desc" value={description} onChange={e => setDescription(e.target.value)} rows={1} className="min-h-9" />
        </div>
        <Button onClick={saveDetails} disabled={isPending || !dirty}>
          {saved ? <Check className="mr-2 h-4 w-4" /> : null}
          {saved ? 'Saved' : 'Save description'}
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {MEAL_TYPES.map(type => {
          const meal = mealFor(type)
          if (!meal) return null
          return (
            <MealSlotCard
              key={type}
              mealType={type}
              recipes={meal.recipes || []}
              disabled={isPending}
              onAddRecipe={() => setAddingTo(meal)}
              onRemoveRecipe={id => removeRecipe(meal.id, id)}
              headerAction={
                <Select value={String(meal.prep_day_offset)} onValueChange={v => changePrep(meal.id, v)}>
                  <SelectTrigger className="h-8 w-36 text-xs" aria-label={`Prep day for ${type}`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PREP_OPTIONS.map(o => (
                      <SelectItem key={o.value} value={o.value}>Prep: {o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              }
            />
          )
        })}
      </div>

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
