import Image from 'next/image'
import { ChefHat } from 'lucide-react'
import { getDailyMealPlansInRange } from '@/lib/db/daily-meals'
import { addDays, eachDateInRange, todayInCostaRica } from '@/lib/meal-dates'
import { getNextMealType } from '@/lib/meal-times'
import { WeekMenu } from '@/components/portal/menu/week-menu'

export default async function PortalMenuPage() {
  const today = todayInCostaRica()
  const end = addDays(today, 6)
  const plans = await getDailyMealPlansInRange(today, end, { withIngredients: true })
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

      {plans.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-card px-6 py-16 text-center">
          <ChefHat className="h-12 w-12 text-muted-foreground" aria-hidden="true" />
          <p className="text-muted-foreground">No menu has been planned for the coming days yet.</p>
        </div>
      ) : (
        <WeekMenu days={days} today={today} plans={plans} nextMeal={nextMeal} />
      )}
    </div>
  )
}
