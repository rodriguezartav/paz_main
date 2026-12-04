import type { DailyMealPlan } from '@/lib/db/daily-meals'
import { MEAL_LABELS } from '@/lib/meal-times'
import { MEAL_TYPES, type MealType } from '@/lib/types'
import { MealCard } from './meal-card'
import { MealCarousel } from './meal-carousel'

export function DayMealCarousel({
  plan,
  nextMeal,
  startAtNextMeal = true,
}: {
  plan: DailyMealPlan
  nextMeal?: MealType
  startAtNextMeal?: boolean
}) {
  return (
    <MealCarousel
      labels={MEAL_TYPES.map((t) => MEAL_LABELS[t])}
      initialIndex={nextMeal && startAtNextMeal ? MEAL_TYPES.indexOf(nextMeal) : 0}
    >
      {MEAL_TYPES.map((t) => (
        <MealCard
          key={t}
          mealType={t}
          meal={plan.meals?.find((m) => m.meal_type === t)}
          isNext={t === nextMeal}
        />
      ))}
    </MealCarousel>
  )
}
