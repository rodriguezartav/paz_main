'use client'

import { ChevronRight, Leaf } from 'lucide-react'
import type { Measurement, ServingTarget, WeeklyMealPlanRecipe } from '@/lib/types'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'

const TARGET_LABELS: Partial<Record<ServingTarget, string>> = {
  eats_all: 'Normal only',
  vegetarian: 'Vegetarian',
  vegan: 'Vegan',
  vegetarian_and_vegan: 'Veg + vegan',
  custom: 'Custom',
}

const UNIT_LABELS: Record<Measurement, string> = { g: 'g', ml: 'ml', unit: 'units', tbsp: 'tbsp' }

function formatAmount(amount: number) {
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(1).replace(/\.0$/, '')
}

export function DishRow({ dish }: { dish: WeeklyMealPlanRecipe }) {
  const recipe = dish.recipe
  const name = recipe?.name || 'Unnamed dish'
  const english = recipe?.english_name
  const target = TARGET_LABELS[dish.serving_target]
  const isVegTarget = ['vegetarian', 'vegan', 'vegetarian_and_vegan'].includes(dish.serving_target)
  const ingredients = [...(recipe?.recipe_ingredients ?? [])].sort((a, b) =>
    (a.ingredient?.name ?? '').localeCompare(b.ingredient?.name ?? ''),
  )

  const row = (
    <div className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 flex-col">
        <span className="text-base font-medium leading-snug text-foreground text-pretty">{name}</span>
        {english && english !== name && (
          <span className="text-sm leading-snug text-muted-foreground text-pretty">{english}</span>
        )}
        {dish.notes && <span className="mt-1 text-sm italic text-paz-clay">{dish.notes}</span>}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {target && (
          <span
            className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
              isVegTarget ? 'bg-paz-sage text-paz-green-hover' : 'bg-muted text-foreground'
            }`}
          >
            {isVegTarget && <Leaf className="h-3 w-3" aria-hidden="true" />}
            {target}
          </span>
        )}
        {recipe && <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />}
      </div>
    </div>
  )

  if (!recipe) return <li className="py-3">{row}</li>

  return (
    <li>
      <Dialog>
        <DialogTrigger asChild>
          <button
            type="button"
            className="-mx-2 w-[calc(100%+1rem)] rounded-lg px-2 py-3 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-paz-green active:bg-muted"
          >
            {row}
            <span className="sr-only">View recipe details</span>
          </button>
        </DialogTrigger>
        <DialogContent className="flex max-h-[85dvh] flex-col gap-5 overflow-y-auto rounded-2xl">
          <DialogHeader className="text-left">
            <DialogTitle className="font-display text-2xl text-foreground text-balance">{name}</DialogTitle>
            {english && english !== name ? (
              <DialogDescription className="text-base">{english}</DialogDescription>
            ) : (
              <DialogDescription className="sr-only">Recipe details</DialogDescription>
            )}
          </DialogHeader>

          {(target || recipe.suitable_for_vegetarian || recipe.suitable_for_vegan) && (
            <div className="flex flex-wrap gap-2">
              {target && (
                <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-foreground">
                  Serves: {target}
                </span>
              )}
              {recipe.suitable_for_vegetarian && (
                <span className="flex items-center gap-1 rounded-full bg-paz-sage px-2.5 py-1 text-xs font-medium text-paz-green-hover">
                  <Leaf className="h-3 w-3" aria-hidden="true" />
                  Vegetarian friendly
                </span>
              )}
              {recipe.suitable_for_vegan && (
                <span className="flex items-center gap-1 rounded-full bg-paz-sage px-2.5 py-1 text-xs font-medium text-paz-green-hover">
                  <Leaf className="h-3 w-3" aria-hidden="true" />
                  Vegan friendly
                </span>
              )}
            </div>
          )}

          {dish.notes && (
            <p className="rounded-lg bg-paz-sand px-3 py-2 text-sm leading-relaxed text-foreground">{dish.notes}</p>
          )}

          {recipe.description && (
            <section className="flex flex-col gap-1">
              <h4 className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Description</h4>
              <p className="text-sm leading-relaxed text-foreground text-pretty">{recipe.description}</p>
            </section>
          )}

          <section className="flex flex-col gap-2">
            <h4 className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
              Ingredients{ingredients.length > 0 && ` (${ingredients.length})`}
            </h4>
            {ingredients.length > 0 ? (
              <ul className="flex flex-col divide-y divide-border rounded-xl border border-border">
                {ingredients.map((ri) => (
                  <li key={ri.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
                    <span className="text-foreground">{ri.ingredient?.name ?? 'Unknown ingredient'}</span>
                    <span className="shrink-0 font-medium tabular-nums text-muted-foreground">
                      {formatAmount(Number(ri.amount))} {UNIT_LABELS[ri.measurement] ?? ri.measurement}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm italic text-muted-foreground">No ingredients listed</p>
            )}
          </section>

          {recipe.notes && (
            <section className="flex flex-col gap-1">
              <h4 className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
                Preparation notes
              </h4>
              <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">{recipe.notes}</p>
            </section>
          )}
        </DialogContent>
      </Dialog>
    </li>
  )
}
