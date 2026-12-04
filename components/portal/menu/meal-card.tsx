import type { DailyMealPlanMeal, MealType } from '@/lib/types'
import { MEAL_LABELS, formatMealTime } from '@/lib/meal-times'
import { HeadcountSplit } from './headcount-split'
import { DishRow } from './dish-row'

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
