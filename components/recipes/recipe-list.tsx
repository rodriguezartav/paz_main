'use client'

import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { Recipe } from '@/lib/types'
import { RecipeTypeToggle } from './recipe-type-toggle'
import { Coffee, Edit, Eye, Settings2 } from 'lucide-react'

interface RecipeListProps {
  recipes: Recipe[]
  onView?: (recipe: Recipe) => void
  onEdit?: (recipe: Recipe) => void
}

export function RecipeList({ recipes, onView, onEdit }: RecipeListProps) {
  return (
    <div className="rounded-lg border border-border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Recipe</TableHead>
            <TableHead className="w-44">Type</TableHead>
            <TableHead className="hidden md:table-cell">Ingredients</TableHead>
            <TableHead className="w-0 text-right">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {recipes.map((recipe) => {
            const ingredients = recipe.recipe_ingredients || []
            const preview = ingredients
              .slice(0, 3)
              .map((ri) => ri.ingredient?.name || 'Unknown')
              .join(', ')
            const remaining = ingredients.length - 3

            return (
              <TableRow key={recipe.id}>
                <TableCell>
                  <button
                    type="button"
                    onClick={() => onView?.(recipe)}
                    className="flex flex-col items-start text-left hover:underline"
                  >
                    <span className="flex items-center gap-2 font-medium text-card-foreground">
                      {recipe.name}
                      {recipe.is_breakfast && (
                        <Coffee className="h-3.5 w-3.5 text-muted-foreground" aria-label="Breakfast" />
                      )}
                    </span>
                    {recipe.english_name && (
                      <span className="text-sm text-muted-foreground">{recipe.english_name}</span>
                    )}
                  </button>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <RecipeTypeToggle key={recipe.type ?? 'none'} recipeId={recipe.id} type={recipe.type} />
                    {recipe.type && recipe.type !== 'main' && recipe.type !== 'side' && (
                      <Badge variant="secondary" className="capitalize">
                        {recipe.type}
                      </Badge>
                    )}
                  </div>
                </TableCell>
                <TableCell className="hidden max-w-md md:table-cell">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="shrink-0 bg-muted/50 text-muted-foreground">
                      {ingredients.length}
                    </Badge>
                    <span className="truncate text-sm text-muted-foreground">
                      {preview}
                      {remaining > 0 && ` +${remaining} more`}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    <Button asChild variant="ghost" size="icon" aria-label={`Open ${recipe.name} in Recipe Manager`}>
                      <Link href={`/recipes/${recipe.id}/manage`}>
                        <Settings2 className="h-4 w-4" />
                      </Link>
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => onView?.(recipe)} aria-label={`View ${recipe.name}`}>
                      <Eye className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => onEdit?.(recipe)} aria-label={`Edit ${recipe.name}`}>
                      <Edit className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
