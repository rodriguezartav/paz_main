import { Leaf } from 'lucide-react'
import type { DailyMealPlanMeal, MealType, ServingTarget, WeeklyMealPlanRecipe } from '@/lib/types'
import { MEAL_LABELS, formatMealTime } from '@/lib/meal-times'
import { HeadcountSplit } from './headcount-split'

const TARGET_LABELS: Partial<Record<ServingTarget, string>> = {
  eats_all: 'Normal only',
  vegetarian: 'Vegetarian',
  vegan: 'Vegan',
  vegetarian_and_vegan: 'Veg + vegan',
  custom: 'Custom',
}

function DishRow({ dish }: { dish: WeeklyMealPlanRecipe }) {
  const name = dish.recipe?.name || 'Unnamed dish'
  const english = dish.recipe?.english_name
  const target = TARGET_LABELS[dish.serving_target]
  const isVegTarget = ['vegetarian', 'vegan', 'vegetarian_and_vegan'].includes(dish.serving_target)

  return (
    <li className="flex items-start justify-between gap-3 py-3">
      <div className="flex min-w-0 flex-col">
        <span className="text-base font-medium leading-snug text-foreground text-pretty">{name}</span>
        {english && english !== name && (
          <span className="text-sm leading-snug text-muted-foreground text-pretty">{english}</span>
        )}
        {dish.notes && <span className="mt-1 text-sm italic text-paz-clay">{dish.notes}</span>}
      </div>
      {target && (
        <span
          className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
            isVegTarget ? 'bg-paz-sage text-paz-green-hover' : 'bg-muted text-foreground'
          }`}
        >
          {isVegTarget && <Leaf className="h-3 w-3" aria-hidden="true" />}
          {target}
        </span>
      )}
    </li>
  )
}

export function MealCard({
  mealType,
  meal,
  isNext,
}: {
  mealType: MealType
  meal?: DailyMealPlanMeal
  isNext: boolean
}) {
  const dishes = [...(meal?.recipes ?? [])].sort((a, b) => a.order_index - b.order_index)

  return (
    <section
      aria-label={MEAL_LABELS[mealType]}
      className={`flex flex-col gap-4 rounded-2xl border bg-card p-4 ${
        isNext ? 'border-paz-green ring-2 ring-paz-green' : 'border-border'
      }`}
    >
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <h3 className="font-display text-xl text-foreground">{MEAL_LABELS[mealType]}</h3>
          <span className="text-sm font-medium tabular-nums text-muted-foreground">{formatMealTime(mealType)}</span>
        </div>
        {isNext && (
          <span className="rounded-full bg-paz-green px-2.5 py-1 text-xs font-medium text-primary-foreground">
            Next up
          </span>
        )}
      </header>

      {meal ? (
        <>
          <HeadcountSplit meal={meal} />
          {meal.notes && (
            <p className="rounded-lg bg-paz-sand px-3 py-2 text-sm leading-relaxed text-foreground">{meal.notes}</p>
          )}
          {dishes.length > 0 ? (
            <ul className="flex flex-col divide-y divide-border border-t border-border">
              {dishes.map((d) => (
                <DishRow key={d.id} dish={d} />
              ))}
            </ul>
          ) : (
            <p className="border-t border-border pt-3 text-sm italic text-muted-foreground">No dishes assigned</p>
          )}
        </>
      ) : (
        <p className="text-sm italic text-muted-foreground">Not planned</p>
      )}
    </section>
  )
}
