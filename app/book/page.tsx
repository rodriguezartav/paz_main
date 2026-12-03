import type { Metadata } from 'next'
import { BookingForm } from './booking-form'

export const metadata: Metadata = {
  title: 'Book your stay — Paz',
  description: 'Check availability and book your stay at Paz.',
}

export default function BookPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col gap-8 px-4 py-12">
      <header className="flex flex-col gap-2">
        <h1 className="text-balance font-serif text-3xl tracking-tight text-foreground md:text-4xl">Book your stay</h1>
        <p className="text-pretty leading-relaxed text-muted-foreground">
          Pick your dates, choose a room, and tell us a little about yourself. We&apos;ll be in touch to confirm.
        </p>
      </header>
      <BookingForm />
    </main>
  )
}
