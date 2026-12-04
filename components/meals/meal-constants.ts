import type { RecipeRole, ServingTarget } from '@/lib/types'

export const RECIPE_ROLES: { value: RecipeRole; label: string }[] = [
  { value: 'main', label: 'Main Dish' },
  { value: 'base', label: 'Base (rice, pasta)' },
  { value: 'protein', label: 'Protein' },
  { value: 'side', label: 'Side Dish' },
  { value: 'salad', label: 'Salad' },
  { value: 'sauce', label: 'Sauce/Dressing' },
  { value: 'vegetarian_alternative', label: 'Vegetarian Alternative' },
  { value: 'vegan_alternative', label: 'Vegan Alternative' },
  { value: 'extra', label: 'Extra' },
]

export const SERVING_TARGETS: { value: ServingTarget; label: string }[] = [
  { value: 'everyone', label: 'Everyone' },
  { value: 'eats_all', label: 'Eats All Only' },
  { value: 'vegetarian', label: 'Vegetarian Only' },
  { value: 'vegan', label: 'Vegan Only' },
  { value: 'vegetarian_and_vegan', label: 'Vegetarian + Vegan' },
]
