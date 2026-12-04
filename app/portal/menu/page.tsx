import Image from 'next/image'
import { ChefHat } from 'lucide-react'
import { getDailyMealPlansInRange } from '@/lib/db/daily-meals'
import { addDays, eachDateInRange, parseDate, todayInCostaRica } from '@/lib/meal-dates'
import { MEAL_LABELS, MEAL_SERVICE_TIMES } from '@/lib/meal-times'
import { MEAL_TYPES, type MealType } from '@/lib/types'
import { DayStrip } from '@/components/portal/menu/day-strip'
import { MealCard } from '@/components/portal/menu/meal-card'
import { MealCarousel } from '@/components/portal/menu/meal-carousel'

function nowInCostaRicaHHMM(): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Costa_Rica',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date())
}

export default async function PortalMenuPage() {
  const today = todayInCostaRica()
  const end = addDays(today, 6)
  const plans = await getDailyMealPlansInRange(today, end, { withIngredients: true })
  const plansByDate = new Map(plans.map((p) => [p.plan_date, p]))
  const days = eachDateInRange(today, end)

  // A meal stays "next up" until an hour after service starts
  const now = nowInCostaRicaHHMM()
  const nextMeal: MealType | undefined = MEAL_TYPES.find((t) => {
    const [h, m] = MEAL_SERVICE_TIMES[t].split(':').map(Number)
    const until = `${String(h + 1).padStart(2, '0')}:${String(m).padStart(2, '0')}`
    return now < until
  })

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
                  <MealCarousel
                    labels={MEAL_TYPES.map((t) => MEAL_LABELS[t])}
                    initialIndex={isToday && nextMeal ? MEAL_TYPES.indexOf(nextMeal) : 0}
                  >
                    {MEAL_TYPES.map((t) => (
                      <MealCard
                        key={t}
                        mealType={t}
                        meal={plan.meals?.find((m) => m.meal_type === t)}
                        isNext={isToday && t === nextMeal}
                      />
                    ))}
                  </MealCarousel>
                )}
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
