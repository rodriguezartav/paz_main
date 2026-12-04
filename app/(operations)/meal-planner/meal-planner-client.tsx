'use client'

import { useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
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
import { createTemplateAction, deleteTemplateAction, duplicateTemplateAction, updateTemplateAction } from './actions'

interface MealPlannerClientProps {
  initialTemplates: DailyMenuTemplate[]
}

function recipeNames(template: DailyMenuTemplate, mealType: MealType): string[] {
  const meal = template.meals?.find(m => m.meal_type === mealType)
  return (meal?.recipes || []).map(r => r.recipe?.name).filter((n): n is string => !!n)
}

export function MealPlannerClient({ initialTemplates }: MealPlannerClientProps) {
  const router = useRouter()
  const [templates, setTemplates] = useState(initialTemplates)
  const [query, setQuery] = useState('')
  const [showInactive, setShowInactive] = useState(false)
  const [isPending, startTransition] = useTransition()

  const [createOpen, setCreateOpen] = useState(false)
  const [duplicateTarget, setDuplicateTarget] = useState<DailyMenuTemplate | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<DailyMenuTemplate | null>(null)
  const [formName, setFormName] = useState('')
  const [formDescription, setFormDescription] = useState('')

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
      const result = await createTemplateAction(formName, formDescription || null)
      if (result.success) {
        setCreateOpen(false)
        router.push(`/meal-planner/${result.template.id}`)
      }
    })
  }

  const handleDuplicate = () => {
    if (!duplicateTarget) return
    startTransition(async () => {
      const result = await duplicateTemplateAction(duplicateTarget.id, formName)
      if (result.success) {
        setTemplates(prev => [...prev, result.template].sort((a, b) => a.name.localeCompare(b.name)))
        setDuplicateTarget(null)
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
            Build a brunch and dinner menu for a single day, then assign it to any date on the meal calendar.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link href="/meal-calendar">
              <CalendarRange className="mr-2 h-4 w-4" />
              Meal Calendar
            </Link>
          </Button>
          <Button
            onClick={() => {
              setFormName('')
              setFormDescription('')
              setCreateOpen(true)
            }}
          >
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
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map(template => {
            const brunch = recipeNames(template, 'brunch')
            const dinner = recipeNames(template, 'dinner')
            return (
              <Card key={template.id} className={template.active ? 'flex flex-col' : 'flex flex-col opacity-60'}>
                <CardHeader className="flex flex-row items-start justify-between gap-2 pb-3">
                  <div className="flex min-w-0 flex-col gap-1">
                    <CardTitle className="truncate text-base">
                      <Link href={`/meal-planner/${template.id}`} className="hover:underline">
                        {template.name}
                      </Link>
                    </CardTitle>
                    {template.description && (
                      <CardDescription className="line-clamp-2">{template.description}</CardDescription>
                    )}
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label={`Actions for ${template.name}`}>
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
                      <DropdownMenuItem
                        onClick={() => {
                          setFormName(`${template.name} (copy)`)
                          setDuplicateTarget(template)
                        }}
                      >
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
                </CardHeader>
                <CardContent className="flex flex-1 flex-col gap-3 text-sm">
                  {([['brunch', brunch, Sun], ['dinner', dinner, Moon]] as const).map(([type, names, Icon]) => (
                    <div key={type} className="flex items-start gap-2">
                      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      <div className="flex min-w-0 flex-col">
                        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{type}</span>
                        <span className="line-clamp-2 text-foreground">
                          {names.length > 0 ? names.join(', ') : <span className="text-muted-foreground">No recipes</span>}
                        </span>
                      </div>
                    </div>
                  ))}
                  {!template.active && <Badge variant="outline" className="w-fit">Inactive</Badge>}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New daily plan</DialogTitle>
            <DialogDescription>A daily plan has one brunch and one dinner. You can add recipes next.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4 py-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="plan-name">Name</Label>
              <Input id="plan-name" value={formName} onChange={e => setFormName(e.target.value)} placeholder="e.g. Tico Day" />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="plan-description">Description (optional)</Label>
              <Textarea id="plan-description" value={formDescription} onChange={e => setFormDescription(e.target.value)} rows={3} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={isPending || !formName.trim()}>
              {isPending ? 'Creating...' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!duplicateTarget} onOpenChange={open => !open && setDuplicateTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Duplicate plan</DialogTitle>
            <DialogDescription>Copies both meals and all their recipes.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2 py-2">
            <Label htmlFor="dup-name">New name</Label>
            <Input id="dup-name" value={formName} onChange={e => setFormName(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDuplicateTarget(null)}>Cancel</Button>
            <Button onClick={handleDuplicate} disabled={isPending || !formName.trim()}>
              {isPending ? 'Duplicating...' : 'Duplicate'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={open => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleteTarget?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Days already assigned on the calendar keep their copied menu. This cannot be undone.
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
