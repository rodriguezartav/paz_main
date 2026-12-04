'use client'

import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Coffee, Sun, Moon, Printer, ArrowLeft } from 'lucide-react'
import type { DailyMealPlan, DailyMealPlanMeal } from '@/lib/types'
import { parseDate } from '@/lib/meal-dates'

interface PrintMenuClientProps {
  start: string
  end: string
  plans: DailyMealPlan[]
}

function formatRange(start: string, end: string): string {
  const opts: Intl.DateTimeFormatOptions = { month: 'long', day: 'numeric', year: 'numeric' }
  const s = parseDate(start).toLocaleDateString('en-US', opts)
  if (start === end) return parseDate(start).toLocaleDateString('en-US', { weekday: 'long', ...opts })
  return `${s} - ${parseDate(end).toLocaleDateString('en-US', opts)}`
}

function MealColumn({ label, meal, icon: Icon }: { label: string; meal?: DailyMealPlanMeal; icon: typeof Sun }) {
  const recipes = meal?.recipes || []
  return (
    <div className="px-3 py-2">
      <div className="mb-2 flex items-center gap-2">
        <Icon className="h-4 w-4 text-gray-600" />
        <h3 className="text-sm font-semibold">{label}</h3>
        {meal && (
          <span className="ml-auto text-xs text-gray-500">
            {meal.headcount_eats_all + meal.headcount_vegetarian + meal.headcount_vegan}p
            {(meal.headcount_vegetarian > 0 || meal.headcount_vegan > 0) && (
              <span className="ml-1">
                ({[meal.headcount_vegetarian > 0 && `${meal.headcount_vegetarian}V`, meal.headcount_vegan > 0 && `${meal.headcount_vegan}VG`]
                  .filter(Boolean)
                  .join(', ')})
              </span>
            )}
          </span>
        )}
      </div>
      {recipes.length > 0 ? (
        <ul className="flex flex-col gap-1.5">
          {recipes.map(r => (
            <li key={r.id} className="flex items-start gap-2">
              <span className="mt-0.5 h-4 w-4 shrink-0 rounded border-2 border-gray-400" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium leading-tight">{r.recipe?.name}</p>
                <div className="flex flex-wrap items-center gap-1 text-xs text-gray-500">
                  <span className="capitalize">{r.recipe_role.replace(/_/g, ' ')}</span>
                  {r.serving_target !== 'everyone' && (
                    <Badge variant="outline" className="border-gray-400 px-1 py-0 text-[10px] text-gray-700">
                      {r.serving_target.replace(/_/g, ' ')}
                    </Badge>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs italic text-gray-400">No recipes</p>
      )}
    </div>
  )
}

export function PrintMenuClient({ start, end, plans }: PrintMenuClientProps) {
  const backHref = start === end ? `/meal-calendar/${start}` : `/meal-calendar?month=${start.slice(0, 7)}`
  return (
    <div className="min-h-screen bg-white text-gray-900">
      <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white px-6 py-4 print:hidden">
        <Button variant="ghost" size="sm" asChild>
          <Link href={backHref}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back
          </Link>
        </Button>
        <Button onClick={() => window.print()}>
          <Printer className="mr-2 h-4 w-4" />
          Print Menu
        </Button>
      </div>

      <div className="mx-auto max-w-4xl px-8 py-10 print:max-w-none print:px-4 print:py-4">
        <header className="mb-8 flex items-center justify-center gap-6 border-b-2 border-gray-300 pb-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/static-qr-code-c7f8eca5609b48965aa23516a65c4e1b-onkN7YKw1kRRQtzqkMogcKMa53n3DY.png"
            alt="QR code for the Paz guest portal"
            className="h-16 w-16 print:h-14 print:w-14"
          />
          <div className="text-center">
            <h1 className="mb-1 text-2xl font-bold tracking-tight">Paz Kitchen Menu</h1>
            <p className="text-lg text-gray-600">{formatRange(start, end)}</p>
          </div>
        </header>

        {plans.length === 0 ? (
          <p className="py-12 text-center text-gray-500">No meal plans assigned for these dates.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {plans.map(plan => {
              const d = parseDate(plan.plan_date)
              return (
                <section key={plan.id} className="break-inside-avoid overflow-hidden rounded-lg border border-gray-300">
                  <div className="flex">
                    <div className="flex min-w-24 flex-col justify-center border-r border-gray-300 bg-gray-100 px-3 py-2">
                      <h2 className="text-sm font-bold">{d.toLocaleDateString('en-US', { weekday: 'long' })}</h2>
                      <p className="text-xs text-gray-500">{d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}</p>
                      {plan.template && <p className="mt-1 text-[11px] text-gray-500">{plan.template.name}</p>}
                    </div>
                    <div className="grid flex-1 grid-cols-3 divide-x divide-gray-200">
                      <MealColumn label="Breakfast" icon={Coffee} meal={plan.meals?.find(m => m.meal_type === 'breakfast')} />
                      <MealColumn label="Brunch" icon={Sun} meal={plan.meals?.find(m => m.meal_type === 'brunch')} />
                      <MealColumn label="Dinner" icon={Moon} meal={plan.meals?.find(m => m.meal_type === 'dinner')} />
                    </div>
                  </div>
                </section>
              )
            })}
          </div>
        )}

        <div className="mt-6 border-t-2 border-gray-300 pt-4">
          <h3 className="mb-2 text-sm font-semibold">Notes</h3>
          <div className="min-h-20 rounded-lg border-2 border-dashed border-gray-300 p-3" />
        </div>
        <footer className="mt-4 text-center text-xs text-gray-400">
          <p>Paz Kitchen - Printed Menu</p>
        </footer>
      </div>

      <style jsx global>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 1.5cm;
          }
          body {
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .break-inside-avoid {
            break-inside: avoid;
            page-break-inside: avoid;
          }
        }
      `}</style>
    </div>
  )
}
