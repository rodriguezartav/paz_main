import { getDailyMealPlansInRange } from '@/lib/db/daily-meals'
import { addDays, eachDateInRange, parseDate, todayInCostaRica } from '@/lib/meal-dates'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { UtensilsCrossed, ChefHat } from 'lucide-react'
import type { DailyMealPlanMeal } from '@/lib/types'

function MealList({ label, time, meal }: { label: string; time: string; meal?: DailyMealPlanMeal }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <UtensilsCrossed className="h-4 w-4 text-primary" />
        <span className="text-sm font-medium text-foreground">{label}</span>
        <span className="text-xs text-muted-foreground">{time}</span>
      </div>
      {meal?.recipes?.length ? (
        <ul className="flex flex-col gap-1 pl-6">
          {meal.recipes.map(r => (
            <li key={r.id} className="text-sm text-muted-foreground">
              {r.recipe?.name || 'Unnamed dish'}
            </li>
          ))}
        </ul>
      ) : (
        <p className="pl-6 text-sm italic text-muted-foreground">Not planned</p>
      )}
    </div>
  )
}

export default async function PortalMenuPage() {
  const today = todayInCostaRica()
  const end = addDays(today, 6)
  const plans = await getDailyMealPlansInRange(today, end)
  const plansByDate = new Map(plans.map(p => [p.plan_date, p]))
  const days = eachDateInRange(today, end)

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="mb-2 font-display text-2xl text-paz-green">Upcoming Menu</h1>
        <p className="text-muted-foreground">The next 7 days in the Paz kitchen</p>
      </div>

      {plans.length === 0 ? (
        <Card className="border-border">
          <CardContent className="py-12 text-center">
            <ChefHat className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
            <p className="text-muted-foreground">No menu has been planned for the coming days yet.</p>
            <p className="mt-2 text-sm text-muted-foreground">Check back soon!</p>
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          {days.map(date => {
            const isToday = date === today
            const plan = plansByDate.get(date)
            const label = parseDate(date).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })
            return (
              <Card key={date} className={`border-border ${isToday ? 'shadow-md ring-2 ring-primary' : ''}`}>
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center gap-2">
                    <span className={`text-base ${isToday ? 'text-primary' : 'text-foreground'}`}>{label}</span>
                    {isToday && (
                      <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-normal text-primary-foreground">
                        Today
                      </span>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {!plan ? (
                    <p className="text-sm italic text-muted-foreground">Menu not yet planned</p>
                  ) : (
                    <div className="grid gap-4 md:grid-cols-3">
                      <MealList label="Breakfast" time="8:00 AM" meal={plan.meals?.find(m => m.meal_type === 'breakfast')} />
                      <MealList label="Brunch" time="10:00 AM" meal={plan.meals?.find(m => m.meal_type === 'brunch')} />
                      <MealList label="Dinner" time="6:00 PM" meal={plan.meals?.find(m => m.meal_type === 'dinner')} />
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
