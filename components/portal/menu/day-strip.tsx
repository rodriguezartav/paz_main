import { parseDate } from '@/lib/meal-dates'

export function DayStrip({
  days,
  today,
  selected,
  planned,
  onSelect,
}: {
  days: string[]
  today: string
  selected: string
  planned: Set<string>
  onSelect: (date: string) => void
}) {
  return (
    <nav
      aria-label="Choose a day"
      className="sticky top-0 z-10 -mx-4 border-b border-border bg-background/95 px-4 py-3 backdrop-blur"
    >
      <ul className="flex gap-2 overflow-x-auto scroll-smooth motion-reduce:scroll-auto">
        {days.map((date) => {
          const d = parseDate(date)
          const isSelected = date === selected
          const isToday = date === today
          return (
            <li key={date} className="shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
                  e.currentTarget.scrollIntoView({
                    behavior: reduceMotion ? 'auto' : 'smooth',
                    block: 'nearest',
                    inline: 'center',
                  })
                  onSelect(date)
                }}
                aria-pressed={isSelected}
                aria-current={isToday ? 'date' : undefined}
                className={`flex w-14 flex-col items-center rounded-xl py-2 transition-colors ${
                  isSelected
                    ? 'bg-paz-green text-primary-foreground'
                    : 'bg-card text-foreground ring-1 ring-border hover:bg-muted'
                }`}
              >
                <span className="text-xs uppercase tracking-wide">
                  {isToday ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'short' })}
                </span>
                <span className="font-display text-xl leading-tight tabular-nums">{d.getDate()}</span>
                <span
                  className={`mt-0.5 h-1.5 w-1.5 rounded-full ${
                    planned.has(date) ? (isSelected ? 'bg-primary-foreground' : 'bg-paz-green') : 'bg-transparent'
                  }`}
                  aria-hidden="true"
                />
                <span className="sr-only">{planned.has(date) ? 'planned' : 'not planned'}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
