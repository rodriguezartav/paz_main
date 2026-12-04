'use client'

import { useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { CalendarRange, Copy, Edit, Moon, MoreHorizontal, Plus, Power, PowerOff, Search, Sun, Trash2 } from 'lucide-react'
import type { DailyMenuTemplate, MealType } from '@/lib/types'
import { PlanDetailsSheet } from '@/components/meal-planner/plan-details-sheet'
import { createTemplateAction, deleteTemplateAction, duplicateTemplateAction, updateTemplateAction } from './actions'

interface MealPlannerClientProps {
  initialTemplates: DailyMenuTemplate[]
}

function recipeNames(template: DailyMenuTemplate, mealType: MealType): string[] {
  const meal = template.meals?.find(m => m.meal_type === mealType)
  return (meal?.recipes || []).map(r => r.recipe?.name).filter((n): n is string => !!n)
}

function mainDishNames(template: DailyMenuTemplate, mealType: MealType): string[] {
  const recipes = (template.meals?.find(m => m.meal_type === mealType)?.recipes || []).filter(r => r.recipe?.name)
  const mains = recipes.filter(r => r.recipe?.type === 'main' || r.recipe_role === 'main')
  const picked = mains.length > 0 ? mains : [...recipes].sort((a, b) => a.order_index - b.order_index).slice(0, 1)
  return picked.map(r => r.recipe!.name)
}

export function MealPlannerClient({ initialTemplates }: MealPlannerClientProps) {
  const router = useRouter()
  const [templates, setTemplates] = useState(initialTemplates)
  const [query, setQuery] = useState('')
  const [showInactive, setShowInactive] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [deleteTarget, setDeleteTarget] = useState<DailyMenuTemplate | null>(null)
  const [detailsTarget, setDetailsTarget] = useState<DailyMenuTemplate | null>(null)

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return templates.filter(t => {
      if (!showInactive && !t.active) return false
      if (!q) return true
      return (
        t.name.toLowerCase().includes(q) ||
        recipeNames(t, 'brunch').some(n => n.toLowerCase().includes(q)) ||
        recipeNames(t, 'dinner').some(n => n.toLowerCase().includes(q))
      )
    })
  }, [templates, query, showInactive])

  const inactiveCount = templates.filter(t => !t.active).length

  const handleCreate = () => {
    startTransition(async () => {
      const result = await createTemplateAction()
      if (result.success) router.push(`/meal-planner/${result.template.id}`)
    })
  }

  const handleDuplicate = (template: DailyMenuTemplate) => {
    startTransition(async () => {
      const result = await duplicateTemplateAction(template.id, `${template.name} (copy)`)
      if (result.success) {
        setTemplates(prev => [...prev, result.template].sort((a, b) => a.name.localeCompare(b.name)))
      }
    })
  }

  const handleToggleActive = (template: DailyMenuTemplate) => {
    startTransition(async () => {
      const result = await updateTemplateAction(template.id, { active: !template.active })
      if (result.success) {
        setTemplates(prev => prev.map(t => (t.id === template.id ? { ...t, active: !template.active } : t)))
      }
    })
  }

  const handleDelete = () => {
    if (!deleteTarget) return
    startTransition(async () => {
      const result = await deleteTemplateAction(deleteTarget.id)
      if (result.success) {
        setTemplates(prev => prev.filter(t => t.id !== deleteTarget.id))
        setDeleteTarget(null)
      }
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold text-foreground">Daily Meal Plans</h1>
          <p className="text-pretty text-muted-foreground">
            Plans are named after their brunch and dinner main dishes. Assign them to dates on the meal calendar.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link href="/meal-calendar">
              <CalendarRange className="mr-2 h-4 w-4" />
              Meal Calendar
            </Link>
          </Button>
          <Button onClick={handleCreate} disabled={isPending}>
            <Plus className="mr-2 h-4 w-4" />
            New Daily Plan
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search plans or recipes"
            className="pl-9"
            aria-label="Search daily plans"
          />
        </div>
        {inactiveCount > 0 && (
          <Button variant="ghost" size="sm" onClick={() => setShowInactive(v => !v)}>
            {showInactive ? 'Hide' : 'Show'} {inactiveCount} inactive
          </Button>
        )}
      </div>

      {visible.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <p className="text-muted-foreground">No daily plans match.</p>
          </CardContent>
        </Card>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {visible.map(template => {
            const brunch = mainDishNames(template, 'brunch')
            const dinner = mainDishNames(template, 'dinner')
            return (
              <li
                key={template.id}
                className={`group relative flex items-start gap-2 rounded-md border bg-card p-3 transition-colors hover:border-primary/50 ${template.active ? '' : 'opacity-60'}`}
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <button
                    type="button"
                    onClick={() => setDetailsTarget(template)}
                    className="text-pretty break-words text-left text-sm font-semibold leading-snug text-foreground after:absolute after:inset-0 after:rounded-md focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring"
                  >
                    {template.name}
                    {!template.active && <span className="ml-2 text-xs font-normal text-muted-foreground">(inactive)</span>}
                  </button>
                  {([['Brunch', brunch, Sun], ['Dinner', dinner, Moon]] as const).map(([label, names, Icon]) => (
                    <p key={label} className="flex min-w-0 items-start gap-1.5 text-xs leading-snug text-muted-foreground">
                      <Icon className="mt-px h-3.5 w-3.5 shrink-0 text-primary" aria-label={label} />
                      <span className="break-words">{names.length > 0 ? names.join(', ') : 'No main dish'}</span>
                    </p>
                  ))}
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="relative z-10 h-7 w-7 shrink-0" aria-label={`Actions for ${template.name}`}>
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem asChild>
                      <Link href={`/meal-planner/${template.id}`}>
                        <Edit className="mr-2 h-4 w-4" />
                        Edit
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleDuplicate(template)}>
                      <Copy className="mr-2 h-4 w-4" />
                      Duplicate
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleToggleActive(template)}>
                      {template.active ? <PowerOff className="mr-2 h-4 w-4" /> : <Power className="mr-2 h-4 w-4" />}
                      {template.active ? 'Deactivate' : 'Activate'}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="text-destructive" onClick={() => setDeleteTarget(template)}>
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            )
          })}
        </ul>
      )}

      <PlanDetailsSheet template={detailsTarget} onOpenChange={open => !open && setDetailsTarget(null)} />

      <AlertDialog open={!!deleteTarget} onOpenChange={open => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleteTarget?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Every meal calendar day planned with this menu will also be removed. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
