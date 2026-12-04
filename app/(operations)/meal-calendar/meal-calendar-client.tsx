'use client'

import { useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Moon,
  Printer,
  RefreshCw,
  Sun,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { DayMealHeadcounts, DietHeadcount } from '@/lib/types'
import { eachDateInRange, formatLongDate, formatMonthLabel, parseDate, shiftMonth } from '@/lib/meal-dates'
import { assignTemplateAction, clearDaysAction, refreshHeadcountsAction } from './actions'
import { MealHeadcountEditor, type MealCounts } from '@/components/meals/meal-headcount-editor'

export interface CalendarDayPlan {
  templateId: string | null
  templateName: string | null
  brunch: string[]
  dinner: string[]
  brunchCounts: PlanMealCounts | null
  dinnerCounts: PlanMealCounts | null
}

type PlanMealCounts = MealCounts & { mealId: string }

const sumCounts = (c: MealCounts | null) =>
  c ? c.headcount_eats_all + c.headcount_vegetarian + c.headcount_vegan : 0

interface MealCalendarClientProps {
  month: string
  today: string
  grid: { start: string; end: string; monthStart: string; monthEnd: string }
  planByDate: Record<string, CalendarDayPlan>
  headcounts: Record<string, DayMealHeadcounts>
  templates: { id: string; name: string }[]
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const CUSTOM_VALUE = '__custom__'

function DietBreakdown({ label, icon: Icon, count }: { label: string; icon: typeof Sun; count: DietHeadcount }) {
  return (
    <div className="flex flex-col gap-2 rounded-md border bg-muted/30 p-3">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-sm font-medium">
          <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
          {label}
        </span>
        <span className="text-lg font-semibold tabular-nums">{count.total}</span>
      </div>
      <dl className="grid grid-cols-3 gap-1 text-xs text-muted-foreground">
        <div className="flex flex-col">
          <dt>Eats all</dt>
          <dd className="font-medium tabular-nums text-foreground">{count.eats_all}</dd>
        </div>
        <div className="flex flex-col">
          <dt>Vegetarian</dt>
          <dd className="font-medium tabular-nums text-foreground">{count.vegetarian}</dd>
        </div>
        <div className="flex flex-col">
          <dt>Vegan</dt>
          <dd className="font-medium tabular-nums text-foreground">{count.vegan}</dd>
        </div>
      </dl>
    </div>
  )
}

export function MealCalendarClient({ month, today, grid, planByDate, headcounts, templates }: MealCalendarClientProps) {
  const router = useRouter()
  const [selected, setSelected] = useState<string[]>([])
  const [multiSelect, setMultiSelect] = useState(false)
  const [templateChoice, setTemplateChoice] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const dates = useMemo(() => eachDateInRange(grid.start, grid.end), [grid.start, grid.end])
  const monthDates = useMemo(() => eachDateInRange(grid.monthStart, grid.monthEnd), [grid.monthStart, grid.monthEnd])

  const stats = useMemo(() => {
    const planned = monthDates.filter(d => planByDate[d]).length
    const meals = monthDates.reduce((sum, d) => sum + (headcounts[d]?.brunch.total ?? 0) + (headcounts[d]?.dinner.total ?? 0), 0)
    const unplannedWithGuests = monthDates.filter(d => !planByDate[d] && (headcounts[d]?.guests ?? 0) > 0).length
    return { planned, meals, unplannedWithGuests }
  }, [monthDates, planByDate, headcounts])

  const toggleDate = (date: string, additive: boolean) => {
    setMessage(null)
    setSelected(prev => {
      if (additive || multiSelect) {
        return prev.includes(date) ? prev.filter(d => d !== date) : [...prev, date].sort()
      }
      return prev.length === 1 && prev[0] === date ? [] : [date]
    })
    if (!additive && !multiSelect) {
      setTemplateChoice(planByDate[date]?.templateId ?? '')
    }
  }

  const selectEmptyDays = () => {
    setMultiSelect(true)
    setSelected(monthDates.filter(d => !planByDate[d] && d >= today))
    setTemplateChoice('')
  }

  const run = (fn: () => Promise<{ success: boolean; error?: string }>, successMessage: string) => {
    startTransition(async () => {
      const result = await fn()
      if (result.success) {
        setMessage(successMessage)
        router.refresh()
      } else {
        setMessage(result.error ?? 'Something went wrong')
      }
    })
  }

  const assign = () => {
    if (!templateChoice || selected.length === 0) return
    const templateId = templateChoice === CUSTOM_VALUE ? null : templateChoice
    const count = selected.length
    run(() => assignTemplateAction(selected, templateId), `Assigned to ${count} day${count === 1 ? '' : 's'}`)
  }

  const clear = () => {
    const toClear = selected.filter(d => planByDate[d])
    if (toClear.length === 0) return
    run(async () => {
      const res = await clearDaysAction(toClear)
      if (res.success) setSelected([])
      return res
    }, `Cleared ${toClear.length} day${toClear.length === 1 ? '' : 's'}`)
  }

  const refreshCounts = () => {
    run(() => refreshHeadcountsAction(grid.monthStart, grid.monthEnd), 'Headcounts updated from guest stays')
  }

  const single = selected.length === 1 ? selected[0] : null
  const singlePlan = single ? planByDate[single] : null
  const singleCounts = single ? headcounts[single] : null

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold text-foreground">Meal Calendar</h1>
          <p className="text-pretty text-muted-foreground">
            Assign a daily meal plan to each day. Guest counts come from stays and check-in/out times.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={refreshCounts} disabled={isPending}>
            <RefreshCw className={cn('mr-2 h-4 w-4', isPending && 'animate-spin')} />
            Sync headcounts
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href={`/meal-calendar/print?start=${grid.monthStart}&end=${grid.monthEnd}`}>
              <Printer className="mr-2 h-4 w-4" />
              Print month
            </Link>
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" asChild>
            <Link href={`/meal-calendar?month=${shiftMonth(month, -1)}`} aria-label="Previous month">
              <ChevronLeft className="h-4 w-4" />
            </Link>
          </Button>
          <h2 className="min-w-44 text-center text-lg font-semibold">{formatMonthLabel(month)}</h2>
          <Button variant="outline" size="icon" asChild>
            <Link href={`/meal-calendar?month=${shiftMonth(month, 1)}`} aria-label="Next month">
              <ChevronRight className="h-4 w-4" />
            </Link>
          </Button>
          {today.slice(0, 7) !== month && (
            <Button variant="ghost" size="sm" asChild>
              <Link href="/meal-calendar">Today</Link>
            </Button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span>
            <span className="font-semibold tabular-nums text-foreground">{stats.planned}</span>/{monthDates.length} days planned
          </span>
          <span>
            <span className="font-semibold tabular-nums text-foreground">{stats.meals}</span> meals to serve
          </span>
          {stats.unplannedWithGuests > 0 && (
            <span className="text-destructive">
              <span className="font-semibold tabular-nums">{stats.unplannedWithGuests}</span> days with guests but no plan
            </span>
          )}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              Click a day to select it. Hold Shift or Ctrl, or turn on multi-select, to pick several.
            </p>
            <div className="flex gap-1">
              <Button variant="ghost" size="sm" onClick={selectEmptyDays}>
                Select empty days
              </Button>
              <Button
                variant={multiSelect ? 'secondary' : 'ghost'}
                size="sm"
                aria-pressed={multiSelect}
                onClick={() => setMultiSelect(v => !v)}
              >
                Multi-select
              </Button>
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border">
            <div className="grid grid-cols-7 border-b bg-muted/50">
              {WEEKDAYS.map(d => (
                <div key={d} className="px-2 py-2 text-center text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {dates.map(date => {
                const inMonth = date >= grid.monthStart && date <= grid.monthEnd
                const plan = planByDate[date]
                const hc = headcounts[date]
                const isSelected = selected.includes(date)
                const isToday = date === today
                const hasGuests = (hc?.guests ?? 0) > 0
                return (
                  <button
                    key={date}
                    type="button"
                    onClick={e => toggleDate(date, e.shiftKey || e.metaKey || e.ctrlKey)}
                    aria-pressed={isSelected}
                    aria-label={`${formatLongDate(date)}, ${hc?.guests ?? 0} guests, ${plan ? plan.templateName ?? 'custom plan' : 'no plan'}`}
                    className={cn(
                      'flex min-h-28 flex-col gap-1.5 border-b border-r p-2 text-left transition-colors hover:bg-accent/40 focus-visible:relative focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      !inMonth && 'bg-muted/20 text-muted-foreground/60',
                      isSelected && 'bg-primary/10 ring-2 ring-inset ring-primary'
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={cn(
                          'flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums',
                          isToday && 'bg-primary text-primary-foreground'
                        )}
                      >
                        {parseDate(date).getDate()}
                      </span>
                      {hasGuests && (
                        <span className="flex items-center gap-1 text-xs tabular-nums text-muted-foreground">
                          <Users className="h-3 w-3" aria-hidden="true" />
                          {hc.guests}
                        </span>
                      )}
                    </div>

                    {plan ? (
                      <span className="line-clamp-2 rounded bg-primary/15 px-1.5 py-0.5 text-xs font-medium text-foreground">
                        {plan.templateName ?? 'Custom day'}
                      </span>
                    ) : inMonth && hasGuests ? (
                      <span className="rounded border border-dashed border-destructive/50 px-1.5 py-0.5 text-xs text-destructive">
                        No plan
                      </span>
                    ) : null}

                    {(hasGuests || plan) && (
                      <span className="mt-auto flex gap-2 text-[11px] tabular-nums text-muted-foreground">
                        <span className="flex items-center gap-0.5">
                          <Sun className="h-3 w-3" aria-hidden="true" />
                          {plan?.brunchCounts ? sumCounts(plan.brunchCounts) : (hc?.brunch.total ?? 0)}
                        </span>
                        <span className="flex items-center gap-0.5">
                          <Moon className="h-3 w-3" aria-hidden="true" />
                          {plan?.dinnerCounts ? sumCounts(plan.dinnerCounts) : (hc?.dinner.total ?? 0)}
                        </span>
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        <aside className="flex h-fit flex-col gap-4 rounded-lg border bg-card p-4 xl:sticky xl:top-4" aria-label="Selected days">
          {selected.length === 0 ? (
            <div className="flex flex-col gap-2 py-6 text-center">
              <p className="font-medium">No day selected</p>
              <p className="text-sm text-muted-foreground">Pick a day on the calendar to see guests and assign a meal plan.</p>
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-col">
                  <h3 className="font-semibold">
                    {single ? formatLongDate(single) : `${selected.length} days selected`}
                  </h3>
                  {single && singleCounts && (
                    <p className="text-sm text-muted-foreground">
                      {singleCounts.guests} guest{singleCounts.guests === 1 ? '' : 's'} on site
                    </p>
                  )}
                </div>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setSelected([])} aria-label="Clear selection">
                  <X className="h-4 w-4" />
                </Button>
              </div>

              {single && singlePlan ? (
                <div className="flex flex-col gap-2">
                  <p className="text-xs text-muted-foreground">People to cook for. Changes save automatically.</p>
                  {singlePlan.brunchCounts && (
                    <MealHeadcountEditor
                      key={`${single}-brunch`}
                      mealId={singlePlan.brunchCounts.mealId}
                      date={single}
                      label="Brunch"
                      icon={Sun}
                      initial={singlePlan.brunchCounts}
                      fromStays={singleCounts?.brunch}
                    />
                  )}
                  {singlePlan.dinnerCounts && (
                    <MealHeadcountEditor
                      key={`${single}-dinner`}
                      mealId={singlePlan.dinnerCounts.mealId}
                      date={single}
                      label="Dinner"
                      icon={Moon}
                      initial={singlePlan.dinnerCounts}
                      fromStays={singleCounts?.dinner}
                    />
                  )}
                </div>
              ) : single && singleCounts ? (
                <div className="flex flex-col gap-2">
                  <DietBreakdown label="Brunch" icon={Sun} count={singleCounts.brunch} />
                  <DietBreakdown label="Dinner" icon={Moon} count={singleCounts.dinner} />
                  <p className="text-xs text-muted-foreground">Assign a plan to adjust the number of people.</p>
                </div>
              ) : null}

              {single && singlePlan && (
                <div className="flex flex-col gap-2 rounded-md border p-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">{singlePlan.templateName ?? 'Custom day'}</span>
                    <Badge variant="secondary">Assigned</Badge>
                  </div>
                  <p className="text-muted-foreground">
                    <span className="font-medium text-foreground">Brunch:</span>{' '}
                    {singlePlan.brunch.join(', ') || 'No recipes'}
                  </p>
                  <p className="text-muted-foreground">
                    <span className="font-medium text-foreground">Dinner:</span>{' '}
                    {singlePlan.dinner.join(', ') || 'No recipes'}
                  </p>
                </div>
              )}

              {!single && (
                <ul className="flex max-h-32 flex-wrap gap-1 overflow-y-auto">
                  {selected.map(d => (
                    <li key={d}>
                      <Badge variant="outline" className="tabular-nums">
                        {parseDate(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex flex-col gap-2">
                <Label htmlFor="assign-template">{singlePlan ? 'Replace with' : 'Assign daily plan'}</Label>
                <Select value={templateChoice} onValueChange={setTemplateChoice}>
                  <SelectTrigger id="assign-template">
                    <SelectValue placeholder="Choose a daily plan" />
                  </SelectTrigger>
                  <SelectContent className="max-h-72">
                    {templates.map(t => (
                      <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                    ))}
                    <SelectItem value={CUSTOM_VALUE}>Custom (empty day)</SelectItem>
                  </SelectContent>
                </Select>
                <Button onClick={assign} disabled={isPending || !templateChoice}>
                  {isPending ? 'Saving...' : selected.length > 1 ? `Assign to ${selected.length} days` : 'Assign'}
                </Button>
                {singlePlan && selected.length === 1 && singlePlan.templateId === templateChoice && (
                  <p className="text-xs text-muted-foreground">Re-assigning resets any changes made to this day.</p>
                )}
              </div>

              <div className="flex flex-wrap gap-2 border-t pt-4">
                {single && singlePlan && (
                  <Button variant="outline" size="sm" asChild className="flex-1">
                    <Link href={`/meal-calendar/${single}`}>
                      <ExternalLink className="mr-2 h-4 w-4" />
                      Edit day
                    </Link>
                  </Button>
                )}
                {selected.some(d => planByDate[d]) && (
                  <Button variant="outline" size="sm" onClick={clear} disabled={isPending} className="flex-1 text-destructive">
                    <Trash2 className="mr-2 h-4 w-4" />
                    Clear
                  </Button>
                )}
              </div>
            </>
          )}

          {message && (
            <p role="status" className="text-sm text-muted-foreground">{message}</p>
          )}
        </aside>
      </div>
    </div>
  )
}
