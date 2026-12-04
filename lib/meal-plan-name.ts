import type { MealType } from '@/lib/types'

export const UNTITLED_PLAN_NAME = 'Untitled plan'

interface NamableMeal {
  meal_type: MealType
  recipes?: { recipe_role: string; order_index: number; recipe?: { name: string; type?: string | null } | null }[]
}

function isMainDish(r: NonNullable<NamableMeal['recipes']>[number]): boolean {
  return r.recipe?.type === 'main' || r.recipe_role === 'main'
}

function leadRecipeName(meal: NamableMeal | undefined): string | null {
  const recipes = [...(meal?.recipes || [])]
    .filter(r => r.recipe?.name)
    .sort(
      (a, b) =>
        Number(a.recipe?.type !== 'main') - Number(b.recipe?.type !== 'main') ||
        Number(!isMainDish(a)) - Number(!isMainDish(b)) ||
        a.order_index - b.order_index
    )
  return recipes[0]?.recipe?.name ?? null
}

export function autoPlanName(meals: NamableMeal[] | undefined): string {
  const brunch = leadRecipeName(meals?.find(m => m.meal_type === 'brunch'))
  const dinner = leadRecipeName(meals?.find(m => m.meal_type === 'dinner'))
  return [brunch, dinner].filter(Boolean).join(' / ') || UNTITLED_PLAN_NAME
}
