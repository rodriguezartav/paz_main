// Date helpers that work on plain YYYY-MM-DD strings to avoid timezone drift.

export function toDateString(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function parseDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(dateStr: string, days: number): string {
  const date = parseDate(dateStr)
  date.setDate(date.getDate() + days)
  return toDateString(date)
}

export function eachDateInRange(startDate: string, endDate: string): string[] {
  const dates: string[] = []
  let current = startDate
  while (current <= endDate) {
    dates.push(current)
    current = addDays(current, 1)
  }
  return dates
}

export function isValidDateString(value: string | undefined | null): value is string {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(parseDate(value).getTime())
}

export function isValidMonthString(value: string | undefined | null): value is string {
  return !!value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
}

export function todayInCostaRica(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Costa_Rica' })
}

/** Grid for a month calendar: Monday-first weeks covering the whole month. */
export function getMonthGrid(month: string): { start: string; end: string; monthStart: string; monthEnd: string } {
  const [y, m] = month.split('-').map(Number)
  const first = new Date(y, m - 1, 1)
  const last = new Date(y, m, 0)
  const gridStart = new Date(first)
  gridStart.setDate(first.getDate() - ((first.getDay() + 6) % 7))
  const gridEnd = new Date(last)
  gridEnd.setDate(last.getDate() + (6 - ((last.getDay() + 6) % 7)))
  return {
    start: toDateString(gridStart),
    end: toDateString(gridEnd),
    monthStart: toDateString(first),
    monthEnd: toDateString(last),
  }
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number)
  const date = new Date(y, m - 1 + delta, 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

export function formatLongDate(dateStr: string): string {
  return parseDate(dateStr).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

export function formatMonthLabel(month: string): string {
  return parseDate(`${month}-01`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
}
