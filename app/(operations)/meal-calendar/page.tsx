import { getDailyMealPlansInRange, getDailyMenuTemplates, getMealHeadcountsForRange } from '@/lib/db/daily-meals'
import { getMonthGrid, isValidMonthString, todayInCostaRica } from '@/lib/meal-dates'
import { MealCalendarClient, type CalendarDayPlan } from './meal-calendar-client'

export const metadata = {
  title: 'Meal Calendar | Paz Operations',
  description: 'Assign a daily meal plan to each day of the month',
}

interface PageProps {
  searchParams: Promise<{ month?: string }>
}

export default async function MealCalendarPage({ searchParams }: PageProps) {
  const { month: monthParam } = await searchParams
  const today = todayInCostaRica()
  const month = isValidMonthString(monthParam) ? monthParam : today.slice(0, 7)
  const grid = getMonthGrid(month)

  const [plans, headcounts, templates] = await Promise.all([
    getDailyMealPlansInRange(grid.start, grid.end),
    getMealHeadcountsForRange(grid.start, grid.end),
    getDailyMenuTemplates(),
  ])

  const planByDate: Record<string, CalendarDayPlan> = {}
  for (const plan of plans) {
    const recipeNames = (meal: 'brunch' | 'dinner') =>
      (plan.meals?.find(m => m.meal_type === meal)?.recipes || [])
        .map(r => r.recipe?.name)
        .filter((n): n is string => !!n)
    const mealCounts = (meal: 'brunch' | 'dinner') => {
      const m = plan.meals?.find(x => x.meal_type === meal)
      return m
        ? {
            mealId: m.id,
            headcount_eats_all: m.headcount_eats_all,
            headcount_vegetarian: m.headcount_vegetarian,
            headcount_vegan: m.headcount_vegan,
          }
        : null
    }
    planByDate[plan.plan_date] = {
      templateId: plan.template_id,
      templateName: plan.template?.name ?? null,
      brunch: recipeNames('brunch'),
      dinner: recipeNames('dinner'),
      brunchCounts: mealCounts('brunch'),
      dinnerCounts: mealCounts('dinner'),
    }
  }

  return (
    <MealCalendarClient
      key={month}
      month={month}
      today={today}
      grid={grid}
      planByDate={planByDate}
      headcounts={headcounts}
      templates={templates.filter(t => t.active).map(t => ({ id: t.id, name: t.name }))}
    />
  )
}
