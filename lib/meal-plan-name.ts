import type { MealType } from '@/lib/types'

export const UNTITLED_PLAN_NAME = 'Untitled plan'

interface NamableMeal {
  meal_type: MealType
  recipes?: {
    recipe_role: string
    order_index: number
    recipe?: { name: string; english_name?: string | null; type?: string | null } | null
  }[]
}

type NameLang = 'es' | 'en'

function isMainDish(r: NonNullable<NamableMeal['recipes']>[number]): boolean {
  return r.recipe?.type === 'main' || r.recipe_role === 'main'
}

function leadRecipeName(meal: NamableMeal | undefined, lang: NameLang): string | null {
  const recipes = [...(meal?.recipes || [])]
    .filter(r => r.recipe?.name)
    .sort(
      (a, b) =>
        Number(a.recipe?.type !== 'main') - Number(b.recipe?.type !== 'main') ||
        Number(!isMainDish(a)) - Number(!isMainDish(b)) ||
        a.order_index - b.order_index
    )
  const lead = recipes[0]?.recipe
  if (!lead) return null
  return lang === 'en' ? lead.english_name?.trim() || lead.name : lead.name
}

/** Plan names are derived from the lead brunch and dinner dishes; 'en' uses English recipe names when set. */
export function autoPlanName(meals: NamableMeal[] | undefined, lang: NameLang = 'es'): string {
  const brunch = leadRecipeName(meals?.find(m => m.meal_type === 'brunch'), lang)
  const dinner = leadRecipeName(meals?.find(m => m.meal_type === 'dinner'), lang)
  return [brunch, dinner].filter(Boolean).join(' / ') || UNTITLED_PLAN_NAME
}
