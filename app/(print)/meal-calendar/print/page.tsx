import { notFound } from 'next/navigation'
import { getDailyMealPlansInRange } from '@/lib/db/daily-meals'
import { eachDateInRange, isValidDateString } from '@/lib/meal-dates'
import { PrintMenuClient } from './print-menu-client'

export const metadata = {
  title: 'Print Menu | Paz Kitchen',
}

interface PageProps {
  searchParams: Promise<{ start?: string; end?: string }>
}

export default async function PrintMenuPage({ searchParams }: PageProps) {
  const { start, end } = await searchParams
  if (!isValidDateString(start) || !isValidDateString(end) || start > end) notFound()
  if (eachDateInRange(start, end).length > 62) notFound()

  const plans = await getDailyMealPlansInRange(start, end)
  return <PrintMenuClient start={start} end={end} plans={plans} />
}
