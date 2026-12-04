'use client'

import { Children, useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

export function MealCarousel({
  labels,
  initialIndex = 0,
  children,
}: {
  labels: string[]
  initialIndex?: number
  children: ReactNode
}) {
  const slides = Children.toArray(children)
  const trackRef = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(initialIndex)

  function slideAt(index: number) {
    return trackRef.current?.children[index] as HTMLElement | undefined
  }

  function goTo(index: number, behavior: ScrollBehavior = 'smooth') {
    const track = trackRef.current
    const slide = slideAt(index)
    if (!track || !slide) return
    track.scrollTo({ left: slide.offsetLeft - track.offsetLeft, behavior })
  }

  useEffect(() => {
    if (initialIndex > 0) goTo(initialIndex, 'instant')
    // Only position the carousel once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function handleScroll() {
    const track = trackRef.current
    if (!track) return
    let nearest = 0
    let best = Infinity
    Array.from(track.children).forEach((child, i) => {
      const distance = Math.abs((child as HTMLElement).offsetLeft - track.offsetLeft - track.scrollLeft)
      if (distance < best) {
        best = distance
        nearest = i
      }
    })
    if (nearest !== active) setActive(nearest)
  }

  const isFirst = active === 0
  const isLast = active === slides.length - 1
  const nextLabel = labels[active + 1]

  return (
    <div className="flex flex-col gap-3" role="region" aria-roledescription="carousel" aria-label="Meals of the day">
      <div className="flex items-center justify-between gap-2 md:hidden">
        <div role="tablist" aria-label="Choose a meal" className="flex rounded-full border border-border bg-card p-1">
          {labels.map((label, i) => (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={i === active}
              onClick={() => goTo(i)}
              className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                i === active ? 'bg-paz-green text-primary-foreground' : 'text-muted-foreground'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => goTo(active - 1)}
            disabled={isFirst}
            aria-label="Previous meal"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-foreground disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => goTo(active + 1)}
            disabled={isLast}
            aria-label="Next meal"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card text-foreground disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        ref={trackRef}
        onScroll={handleScroll}
        className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-1 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden"
      >
        {slides.map((slide, i) => (
          <div
            key={labels[i]}
            role="group"
            aria-roledescription="slide"
            aria-label={`${labels[i]}, ${i + 1} of ${slides.length}`}
            className="w-[86%] shrink-0 snap-start md:w-auto"
          >
            {slide}
          </div>
        ))}
      </div>

      <div className="flex items-center justify-center gap-3 md:hidden" aria-live="polite">
        <div className="flex gap-1.5" aria-hidden="true">
          {slides.map((_, i) => (
            <span
              key={i}
              className={`h-1.5 rounded-full transition-all ${i === active ? 'w-5 bg-paz-green' : 'w-1.5 bg-border'}`}
            />
          ))}
        </div>
        <span className="text-xs text-muted-foreground">
          {nextLabel ? `Swipe for ${nextLabel.toLowerCase()}` : 'Swipe back for earlier meals'}
        </span>
      </div>
    </div>
  )
}
