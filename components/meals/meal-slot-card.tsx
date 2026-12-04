'use client'

import type { ReactNode } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Coffee, Moon, Plus, Sun, X } from 'lucide-react'
import type { MealType, Recipe, RecipeRole, ServingTarget } from '@/lib/types'

interface SlotRecipe {
  id: string
  recipe_role: RecipeRole
  serving_target: ServingTarget
  recipe?: Recipe
}

interface MealSlotCardProps {
  mealType: MealType
  recipes: SlotRecipe[]
  headerAction?: ReactNode
  children?: ReactNode
  disabled?: boolean
  onAddRecipe: () => void
  onRemoveRecipe: (assignmentId: string) => void
}

export function MealSlotCard({
  mealType,
  recipes,
  headerAction,
  children,
  disabled,
  onAddRecipe,
  onRemoveRecipe,
}: MealSlotCardProps) {
  const Icon = mealType === 'breakfast' ? Coffee : mealType === 'brunch' ? Sun : Moon
  return (
    <Card className="flex flex-col">
      <CardHeader className="flex flex-row items-center justify-between gap-2 border-b py-3">
        <CardTitle className="flex items-center gap-2 text-base capitalize">
          <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
          {mealType}
        </CardTitle>
        {headerAction}
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3 pt-4">
        {children}
        {recipes.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {recipes.map(r => (
              <li key={r.id} className="flex items-start justify-between gap-2 rounded-md border bg-muted/30 px-3 py-2">
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="truncate text-sm font-medium">{r.recipe?.name ?? 'Unknown recipe'}</span>
                  <span className="flex flex-wrap gap-1">
                    <Badge variant="secondary" className="px-1.5 py-0 text-[11px] capitalize">
                      {r.recipe_role.replace(/_/g, ' ')}
                    </Badge>
                    {r.serving_target !== 'everyone' && (
                      <Badge variant="outline" className="px-1.5 py-0 text-[11px] capitalize">
                        {r.serving_target.replace(/_/g, ' ')}
                      </Badge>
                    )}
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 shrink-0"
                  disabled={disabled}
                  onClick={() => onRemoveRecipe(r.id)}
                  aria-label={`Remove ${r.recipe?.name ?? 'recipe'}`}
                >
                  <X className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-md border border-dashed py-6 text-center text-sm text-muted-foreground">
            No recipes yet
          </p>
        )}
        <Button variant="outline" size="sm" className="mt-auto" onClick={onAddRecipe} disabled={disabled}>
          <Plus className="mr-1 h-4 w-4" />
          Add Recipe
        </Button>
      </CardContent>
    </Card>
  )
}
