import { notFound } from 'next/navigation'
import { getRecipes } from '@/lib/db/queries'
import { getDailyMealPlanByDate, getDailyMenuTemplates, getMealHeadcountsForRange } from '@/lib/db/daily-meals'
import { isValidDateString } from '@/lib/meal-dates'
import { DayEditorClient } from './day-editor-client'

export const metadata = {
  title: 'Day Menu | Paz Operations',
  description: 'Edit the brunch and dinner menu for a single day',
}

interface PageProps {
  params: Promise<{ date: string }>
}

export default async function DayEditorPage({ params }: PageProps) {
  const { date } = await params
  if (!isValidDateString(date)) notFound()

  const [plan, recipes, templates, headcounts] = await Promise.all([
    getDailyMealPlanByDate(date),
    getRecipes(),
    getDailyMenuTemplates(),
    getMealHeadcountsForRange(date, date),
  ])

  return (
    <DayEditorClient
      key={`${date}-${plan?.id ?? 'none'}`}
      date={date}
      plan={plan}
      recipes={recipes}
      templates={templates.filter(t => t.active).map(t => ({ id: t.id, name: t.name }))}
      guestCounts={headcounts[date]}
    />
  )
}
