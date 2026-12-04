import { getPublicActivitiesForNextDays, getUnresolvedShortageReports, getIngredients } from '@/lib/db/queries'
import { getDailyMealPlansInRange } from '@/lib/db/daily-meals'
import { getNextMealType } from '@/lib/meal-times'
import { DayMealCarousel } from '@/components/portal/menu/day-meal-carousel'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { UtensilsCrossed, CalendarCheck, Sun, Leaf, BookOpen } from 'lucide-react'
import Link from 'next/link'
import { ShortageReportSection } from './shortage-report-section'

// Costa Rica timezone (GMT-6)
const TIMEZONE = 'America/Costa_Rica'

function getTodayInTimezone(): Date {
  // Get current date string in Costa Rica timezone
  const dateStr = new Date().toLocaleDateString('en-CA', { timeZone: TIMEZONE })
  const [year, month, day] = dateStr.split('-').map(Number)
  return new Date(year, month - 1, day)
}

function formatDateYMD(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function formatDayLabel(dateStr: string, isToday: boolean): string {
  if (isToday) return 'Today'
  const today = getTodayInTimezone()
  const tomorrow = new Date(today)
  tomorrow.setDate(today.getDate() + 1)
  if (dateStr === formatDateYMD(tomorrow)) return 'Tomorrow'
  // Parse the date string to display
  const [year, month, day] = dateStr.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
}

export default async function PortalPage() {
  const today = getTodayInTimezone()
  const todayStr = formatDateYMD(today)
  const startDate = todayStr
  const endDateObj = new Date(today)
  endDateObj.setDate(today.getDate() + 2) // Next 3 days (today + 2)
  const endDate = formatDateYMD(endDateObj)
  
  const [activities, plans, shortageReports, ingredients] = await Promise.all([
    getPublicActivitiesForNextDays(3),
    getDailyMealPlansInRange(startDate, endDate, { withIngredients: true }),
    getUnresolvedShortageReports(),
    getIngredients(),
  ])

  const previewPlan = [...plans].sort((a, b) => a.plan_date.localeCompare(b.plan_date))[0]

  const upcomingActivities = activities.slice(0, 3)

  return (
    <div className="space-y-8">
      {/* Welcome Header */}
      <div className="text-center py-8">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-4">
          <Leaf className="h-8 w-8 text-primary" />
        </div>
        <h1 className="text-3xl font-display text-paz-green mb-2">
          Welcome to Paz
        </h1>
        <p className="text-muted-foreground max-w-md mx-auto">
          Your home between the rainforest and the ocean. Here you will find everything you need for your stay.
        </p>
      </div>

      {/* Content Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {/* Next 3 Days Menu */}
        <Card className="min-w-0 md:col-span-2 lg:col-span-2 border-border">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-lg">
                <UtensilsCrossed className="h-5 w-5 text-primary" />
                Menu
              </CardTitle>
              <Link href="/portal/menu" className="text-xs text-primary hover:underline">
                View full week &rarr;
              </Link>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {previewPlan ? (
              <>
                <p className="text-sm font-medium text-paz-green">
                  {formatDayLabel(previewPlan.plan_date, previewPlan.plan_date === todayStr)}
                  {previewPlan.template?.name && (
                    <span className="font-normal text-muted-foreground"> · {previewPlan.template.name}</span>
                  )}
                </p>
                <DayMealCarousel
                  plan={previewPlan}
                  nextMeal={previewPlan.plan_date === todayStr ? getNextMealType() : undefined}
                />
              </>
            ) : (
              <p className="rounded-2xl border border-dashed border-border px-4 py-6 text-center text-sm italic text-muted-foreground">
                Menu not yet planned
              </p>
            )}
          </CardContent>
        </Card>

        {/* Upcoming Activities Preview */}
        <Link href="/portal/activities">
          <Card className="h-full hover:shadow-md transition-shadow cursor-pointer border-border">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg">
                <CalendarCheck className="h-5 w-5 text-primary" />
                Upcoming Activities
              </CardTitle>
            </CardHeader>
            <CardContent>
              {upcomingActivities.length > 0 ? (
                <div className="space-y-3">
                  {upcomingActivities.map((activity) => {
                    const isActivityToday = activity.date === todayStr
                    const [year, month, day] = activity.date.split('-').map(Number)
                    const activityDate = new Date(year, month - 1, day)
                    
                    return (
                      <div key={activity.id} className="border-l-2 border-primary/30 pl-3">
                        <p className="text-sm font-medium text-foreground">
                          {activity.title}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {isActivityToday ? 'Today' : activityDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                          {activity.start_time && ` at ${activity.start_time.slice(0, 5)}`}
                        </p>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No activities scheduled. Enjoy the tranquility!
                </p>
              )}
              <p className="text-xs text-primary mt-4">
                View all activities &rarr;
              </p>
            </CardContent>
          </Card>
        </Link>

        {/* House Guidelines */}
        <Link href="/portal/guidelines">
          <Card className="h-full hover:shadow-md transition-shadow cursor-pointer border-border">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg">
                <BookOpen className="h-5 w-5 text-primary" />
                House Guidelines
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-4">
                Simple guidelines to help us live well together in community.
              </p>
              <ul className="text-sm text-muted-foreground space-y-1 mb-4">
                <li>• Shared spaces and kitchen</li>
                <li>• Ocean and jungle safety</li>
                <li>• Water and power conservation</li>
              </ul>
              <p className="text-xs text-primary">
                Read guidelines &rarr;
              </p>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Shortage Report Section */}
      <ShortageReportSection reports={shortageReports} ingredients={ingredients} />

      {/* Daily Reminder */}
      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <Sun className="h-8 w-8 text-primary flex-shrink-0 mt-1" />
            <div>
              <h3 className="font-semibold text-foreground mb-2">
                Daily Rhythm
              </h3>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>Breakfast is served at <strong>7:00 AM</strong></li>
                <li>Brunch is served at <strong>11:30 AM</strong></li>
                <li>Dinner is served at <strong>6:00 PM</strong></li>
                <li>Quiet hours begin at <strong>9:00 PM</strong></li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
