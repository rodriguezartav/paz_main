import Image from 'next/image'
import { ChefHat } from 'lucide-react'
import { getDailyMealPlansInRange } from '@/lib/db/daily-meals'
import { addDays, eachDateInRange, parseDate, todayInCostaRica } from '@/lib/meal-dates'
import { getNextMealType } from '@/lib/meal-times'
import { DayStrip } from '@/components/portal/menu/day-strip'
import { DayMealCarousel } from '@/components/portal/menu/day-meal-carousel'

export default async function PortalMenuPage() {
  const today = todayInCostaRica()
  const end = addDays(today, 6)
  const plans = await getDailyMealPlansInRange(today, end, { withIngredients: true })
  const plansByDate = new Map(plans.map((p) => [p.plan_date, p]))
  const days = eachDateInRange(today, end)

  const nextMeal = getNextMealType()

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="font-display text-3xl text-paz-green">{"This Week's Menu"}</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Breakfast 7:00 AM · Brunch 11:30 AM · Dinner 6:00 PM
          </p>
          <p className="text-xs text-muted-foreground">Tap a dish to see its recipe.</p>
        </div>
        <Image src="/logo.png" alt="Paz Salvaje" width={64} height={61} className="h-auto w-12 shrink-0 md:hidden" />
      </header>

      <DayStrip days={days} today={today} planned={new Set(plansByDate.keys())} />

      {plans.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-card px-6 py-16 text-center">
          <ChefHat className="h-12 w-12 text-muted-foreground" aria-hidden="true" />
          <p className="text-muted-foreground">No menu has been planned for the coming days yet.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-10">
          {days.map((date) => {
            const isToday = date === today
            const plan = plansByDate.get(date)
            const d = parseDate(date)
            return (
              <article key={date} id={`day-${date}`} className="flex scroll-mt-28 flex-col gap-4">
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
                    <span className="max-w-[55%] truncate text-right text-sm text-muted-foreground">
                      {plan.template.name}
                    </span>
                  )}
                </div>

                {!plan ? (
                  <p className="rounded-2xl border border-dashed border-border px-4 py-6 text-center text-sm italic text-muted-foreground">
                    Menu not yet planned
                  </p>
                ) : (
                  <DayMealCarousel plan={plan} nextMeal={isToday ? nextMeal : undefined} />
                )}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
