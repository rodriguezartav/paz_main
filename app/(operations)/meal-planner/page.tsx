import { getDailyMenuTemplates } from '@/lib/db/daily-meals'
import { MealPlannerClient } from './meal-planner-client'

export const metadata = {
  title: 'Meal Planner - Paz Operations',
  description: 'Daily meal plans you can assign to any day of the month',
}

export default async function MealPlannerPage() {
  const templates = await getDailyMenuTemplates()
  return <MealPlannerClient initialTemplates={templates} />
}
