'use client'

import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { MealType, Recipe, RecipeRole, ServingTarget } from '@/lib/types'
import { RECIPE_ROLES, SERVING_TARGETS } from './meal-constants'

interface AddRecipeDialogProps {
  open: boolean
  mealType: MealType | null
  recipes: Recipe[]
  pending: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: (recipeId: string, role: RecipeRole, target: ServingTarget) => void
}

export function AddRecipeDialog({ open, mealType, recipes, pending, onOpenChange, onConfirm }: AddRecipeDialogProps) {
  const [recipeId, setRecipeId] = useState('')
  const [role, setRole] = useState<RecipeRole>('main')
  const [target, setTarget] = useState<ServingTarget>('everyone')

  const sortedRecipes = useMemo(
    () =>
      [...recipes].sort((a, b) => {
        const aMatch = a.meal_type === mealType ? 0 : 1
        const bMatch = b.meal_type === mealType ? 0 : 1
        return aMatch - bMatch || a.name.localeCompare(b.name)
      }),
    [recipes, mealType]
  )

  const handleOpenChange = (next: boolean) => {
    if (next) {
      setRecipeId('')
      setRole('main')
      setTarget('everyone')
    }
    onOpenChange(next)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add recipe to <span className="capitalize">{mealType}</span></DialogTitle>
          <DialogDescription>Recipes for this meal type are listed first.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 py-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="add-recipe-select">Recipe</Label>
            <Select value={recipeId} onValueChange={setRecipeId}>
              <SelectTrigger id="add-recipe-select">
                <SelectValue placeholder="Select a recipe" />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                {sortedRecipes.map(recipe => (
                  <SelectItem key={recipe.id} value={recipe.id}>
                    <span className="flex items-center gap-2">
                      {recipe.name}
                      {recipe.suitable_for_vegan ? (
                        <Badge variant="outline" className="px-1 py-0 text-[10px]">Vegan</Badge>
                      ) : recipe.suitable_for_vegetarian ? (
                        <Badge variant="outline" className="px-1 py-0 text-[10px]">Veg</Badge>
                      ) : null}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="add-recipe-role">Role</Label>
              <Select value={role} onValueChange={v => setRole(v as RecipeRole)}>
                <SelectTrigger id="add-recipe-role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RECIPE_ROLES.map(r => (
                    <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="add-recipe-target">Serves</Label>
              <Select value={target} onValueChange={v => setTarget(v as ServingTarget)}>
                <SelectTrigger id="add-recipe-target">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SERVING_TARGETS.map(t => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)}>Cancel</Button>
          <Button onClick={() => onConfirm(recipeId, role, target)} disabled={pending || !recipeId}>
            {pending ? 'Adding...' : 'Add Recipe'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
