'use client'

import Link from 'next/link'
import { Coffee, Edit, Moon, Sun } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import type { DailyMenuTemplate, MealType } from '@/lib/types'

const MEALS: { type: MealType; label: string; Icon: typeof Sun }[] = [
  { type: 'breakfast', label: 'Breakfast', Icon: Coffee },
  { type: 'brunch', label: 'Brunch', Icon: Sun },
  { type: 'dinner', label: 'Dinner', Icon: Moon },
]

interface PlanDetailsSheetProps {
  template: DailyMenuTemplate | null
  onOpenChange: (open: boolean) => void
}

export function PlanDetailsSheet({ template, onOpenChange }: PlanDetailsSheetProps) {
  return (
    <Sheet open={!!template} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-0 overflow-y-auto sm:max-w-md">
        {template && (
          <>
            <SheetHeader>
              <SheetTitle className="text-pretty pr-6">{template.name}</SheetTitle>
              <SheetDescription>
                {template.active ? 'Active plan' : 'Inactive plan'}
                {template.description ? ` · ${template.description}` : ''}
              </SheetDescription>
            </SheetHeader>

            <div className="flex flex-1 flex-col gap-6 px-4 pb-4">
              {MEALS.map(({ type, label, Icon }) => {
                const meal = template.meals?.find(m => m.meal_type === type)
                const recipes = [...(meal?.recipes || [])]
                  .filter(r => r.recipe)
                  .sort((a, b) => Number(!isMain(a)) - Number(!isMain(b)) || a.order_index - b.order_index)
                return (
                  <section key={type} className="flex flex-col gap-2" aria-labelledby={`meal-${type}`}>
                    <h3 id={`meal-${type}`} className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
                      {label}
                      {meal && meal.prep_day_offset !== 0 && (
                        <span className="text-xs font-normal text-muted-foreground">
                          prep {Math.abs(meal.prep_day_offset)} day{Math.abs(meal.prep_day_offset) === 1 ? '' : 's'}{' '}
                          {meal.prep_day_offset < 0 ? 'before' : 'after'}
                        </span>
                      )}
                    </h3>
                    {recipes.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No recipes</p>
                    ) : (
                      <ul className="flex flex-col divide-y rounded-md border">
                        {recipes.map(r => (
                          <li key={r.id} className="flex items-center justify-between gap-3 px-3 py-2">
                            <Link
                              href={`/recipes/${r.recipe_id}/manage`}
                              className="min-w-0 break-words text-sm text-foreground hover:underline"
                            >
                              {r.recipe!.name}
                            </Link>
                            <Badge variant={isMain(r) ? 'default' : 'secondary'} className="shrink-0 capitalize">
                              {r.recipe!.type || r.recipe_role}
                            </Badge>
                          </li>
                        ))}
                      </ul>
                    )}
                    {meal?.notes && <p className="text-pretty text-xs leading-relaxed text-muted-foreground">{meal.notes}</p>}
                  </section>
                )
              })}
            </div>

            <SheetFooter>
              <Button asChild>
                <Link href={`/meal-planner/${template.id}`}>
                  <Edit className="mr-2 h-4 w-4" />
                  Edit plan
                </Link>
              </Button>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}

function isMain(r: { recipe_role: string; recipe?: { type: string | null } | null }) {
  return r.recipe?.type === 'main' || r.recipe_role === 'main'
}
