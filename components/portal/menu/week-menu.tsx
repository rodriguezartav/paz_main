'use client'

import { useRef, useState } from 'react'
import type { DailyMealPlan } from '@/lib/db/daily-meals'
import type { MealType } from '@/lib/types'
import { parseDate } from '@/lib/meal-dates'
import { DayStrip } from './day-strip'
import { DayMealCarousel } from './day-meal-carousel'

export function WeekMenu({
  days,
  today,
  plans,
  nextMeal,
}: {
  days: string[]
  today: string
  plans: DailyMealPlan[]
  nextMeal: MealType
}) {
  const [selected, setSelected] = useState(today)
  const [hasPickedDay, setHasPickedDay] = useState(false)

  const plansByDate = new Map(plans.map((p) => [p.plan_date, p]))
  const plan = plansByDate.get(selected)
  const isToday = selected === today
  const d = parseDate(selected)

  const sectionRef = useRef<HTMLElement>(null)

  function selectDay(date: string) {
    setSelected(date)
    setHasPickedDay(true)
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    requestAnimationFrame(() => {
      sectionRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
    })
  }

  return (
    <>
      <DayStrip
        days={days}
        today={today}
        selected={selected}
        planned={new Set(plansByDate.keys())}
        onSelect={selectDay}
      />

      <section
        ref={sectionRef}
        key={selected}
        aria-live="polite"
        aria-label="Selected day menu"
        className="flex scroll-mt-28 flex-col gap-4 animate-in fade-in slide-in-from-bottom-3 duration-300 motion-reduce:animate-none"
      >
        <div className="flex items-end justify-between gap-3 border-b border-border pb-2">
          <div className="flex flex-col">
            <span className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
              {d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}
            </span>
            <h2 className={`font-display text-2xl ${isToday ? 'text-paz-green' : 'text-foreground'}`}>
              {isToday ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'long' })}
            </h2>
          </div>
          {plan?.template?.name && (
            <span className="max-w-[55%] truncate text-right text-sm text-muted-foreground">{plan.template.name}</span>
          )}
        </div>

        {!plan ? (
          <p className="rounded-2xl border border-dashed border-border px-4 py-6 text-center text-sm italic text-muted-foreground">
            Menu not yet planned
          </p>
        ) : (
          <DayMealCarousel
            key={selected}
            plan={plan}
            nextMeal={isToday ? nextMeal : undefined}
            startAtNextMeal={isToday && !hasPickedDay}
          />
        )}
      </section>
    </>
  )
}
