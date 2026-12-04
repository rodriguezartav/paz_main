import type { DailyMealPlanMeal } from '@/lib/types'

export function HeadcountSplit({ meal }: { meal: DailyMealPlanMeal }) {
  const normal = meal.headcount_eats_all || 0
  const vegetarian = meal.headcount_vegetarian || 0
  const vegan = meal.headcount_vegan || 0
  const total = normal + vegetarian + vegan

  const segments = [
    { key: 'normal', label: 'Normal', count: normal, bar: 'bg-paz-text', dot: 'bg-paz-text' },
    { key: 'vegetarian', label: 'Vegetarian', count: vegetarian, bar: 'bg-paz-green', dot: 'bg-paz-green' },
    { key: 'vegan', label: 'Vegan', count: vegan, bar: 'bg-paz-clay', dot: 'bg-paz-clay' },
  ].filter((s) => s.key !== 'vegan' || s.count > 0)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline gap-2">
        <span className="font-display text-5xl leading-none tabular-nums text-foreground">{total}</span>
        <span className="text-sm text-muted-foreground">{total === 1 ? 'person' : 'people'}</span>
      </div>

      {total > 0 && (
        <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
          {segments.map((s) =>
            s.count > 0 ? <div key={s.key} className={s.bar} style={{ width: `${(s.count / total) * 100}%` }} /> : null,
          )}
        </div>
      )}

      <dl className="flex flex-wrap gap-x-5 gap-y-1">
        {segments.map((s) => (
          <div key={s.key} className="flex items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-full ${s.dot}`} aria-hidden="true" />
            <dt className="text-sm text-muted-foreground">{s.label}</dt>
            <dd className="text-base font-semibold tabular-nums text-foreground">{s.count}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
