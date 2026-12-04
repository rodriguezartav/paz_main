'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarPlus, Loader2, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { createRoomReservationAction } from '@/app/(operations)/reservations/actions'
import { nightsBetween, splitEvenly } from '@/lib/reservations/split'
import type { Diet, Gender } from '@/lib/types'
import { ChipPicker } from './chip-picker'
import { activitiesInRange, formatActivity, formatMoney, type ReservationOptions } from './types'

interface NewGuestDraft {
  key: number
  name: string
  email: string
  gender: Gender
  diet: Diet
}

export function NewReservationDialog({ options }: { options: ReservationOptions }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const [roomId, setRoomId] = useState('')
  const [arrival, setArrival] = useState('')
  const [departure, setDeparture] = useState('')
  const [nightlyRate, setNightlyRate] = useState('')
  const [notes, setNotes] = useState('')
  const [guestIds, setGuestIds] = useState<string[]>([])
  const [newGuests, setNewGuests] = useState<NewGuestDraft[]>([])
  const [mealPlanIds, setMealPlanIds] = useState<string[]>([])
  const [activityIds, setActivityIds] = useState<string[]>([])

  const reset = () => {
    setRoomId('')
    setArrival('')
    setDeparture('')
    setNightlyRate('')
    setNotes('')
    setGuestIds([])
    setNewGuests([])
    setMealPlanIds([])
    setActivityIds([])
    setError(null)
  }

  const nights = arrival && departure ? nightsBetween(arrival, departure) : 0
  const rate = Number(nightlyRate) || 0
  const total = Math.round(nights * rate * 100) / 100

  const guestNames = [
    ...guestIds.map((id) => options.guests.find((g) => g.id === id)?.name ?? 'Guest'),
    ...newGuests.map((g) => g.name.trim() || 'New guest'),
  ]
  const shares = splitEvenly(total, guestNames.length)

  const inRangeActivities = activitiesInRange(options.activities, arrival, departure)

  const handleRoomChange = (id: string) => {
    setRoomId(id)
    const room = options.rooms.find((r) => r.id === id)
    if (room && room.default_rate > 0) setNightlyRate(String(room.default_rate))
  }

  const updateNewGuest = (key: number, patch: Partial<NewGuestDraft>) =>
    setNewGuests((prev) => prev.map((g) => (g.key === key ? { ...g, ...patch } : g)))

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)
    if (!roomId) return setError('Choose a room.')
    if (guestNames.length === 0) return setError('Add at least one guest.')

    startTransition(async () => {
      const result = await createRoomReservationAction({
        room_id: roomId,
        arrival_date: arrival,
        departure_date: departure,
        nightly_rate: rate,
        notes,
        guest_ids: guestIds,
        new_guests: newGuests.map(({ name, email, gender, diet }) => ({ name, email, gender, diet })),
        meal_plan_ids: mealPlanIds,
        activity_ids: activityIds.filter((id) => inRangeActivities.some((a) => a.id === id)),
      })
      if (!result.ok) {
        setError(result.error)
        return
      }
      setOpen(false)
      reset()
      router.refresh()
    })
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) setError(null)
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <CalendarPlus className="mr-2 h-4 w-4" />
          New reservation
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>New room reservation</DialogTitle>
          <DialogDescription>
            Book a room, add the guests sharing it, and attach meal plans and activities. Each guest gets their own bill
            for an equal share of the room.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-6">
          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-3 text-sm font-medium text-foreground">Room and dates</legend>
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="res-room">Room</Label>
              <Select value={roomId} onValueChange={handleRoomChange}>
                <SelectTrigger id="res-room" className="w-full">
                  <SelectValue placeholder="Choose a room" />
                </SelectTrigger>
                <SelectContent>
                  {options.rooms.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.name}
                      {r.building ? ` · ${r.building}` : ''} <span className="capitalize text-muted-foreground">({r.room_type})</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="res-arrival">Arrival</Label>
              <Input id="res-arrival" type="date" required value={arrival} onChange={(e) => setArrival(e.target.value)} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="res-departure">Departure</Label>
              <Input
                id="res-departure"
                type="date"
                required
                min={arrival || undefined}
                value={departure}
                onChange={(e) => setDeparture(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="res-rate">Room price per night (USD)</Label>
              <Input
                id="res-rate"
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                required
                value={nightlyRate}
                onChange={(e) => setNightlyRate(e.target.value)}
                placeholder="0.00"
              />
              <p className="text-xs text-muted-foreground">Prefilled from the resident rate for the room type. This is the price of the whole room.</p>
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-3">
            <legend className="mb-3 text-sm font-medium text-foreground">Guests</legend>
            <ChipPicker
              label="Existing guests"
              placeholder="Add an existing guest"
              emptyText="No more guests to add"
              options={options.guests.map((g) => ({ id: g.id, label: `${g.name} (${g.email})` }))}
              selected={guestIds.map((id) => ({ id, label: options.guests.find((g) => g.id === id)?.name ?? 'Guest' }))}
              onAdd={(id) => setGuestIds((prev) => [...prev, id])}
              onRemove={(id) => setGuestIds((prev) => prev.filter((g) => g !== id))}
            />

            {newGuests.map((g, i) => (
              <div key={g.key} className="grid gap-3 rounded-md border border-border p-3 sm:grid-cols-[1fr_1fr_auto]">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`ng-name-${g.key}`}>New guest {i + 1} name</Label>
                  <Input id={`ng-name-${g.key}`} required value={g.name} onChange={(e) => updateNewGuest(g.key, { name: e.target.value })} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`ng-email-${g.key}`}>Email</Label>
                  <Input
                    id={`ng-email-${g.key}`}
                    type="email"
                    required
                    value={g.email}
                    onChange={(e) => updateNewGuest(g.key, { email: e.target.value })}
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="self-end"
                  onClick={() => setNewGuests((prev) => prev.filter((x) => x.key !== g.key))}
                  aria-label={`Remove new guest ${i + 1}`}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`ng-gender-${g.key}`}>Gender</Label>
                  <Select value={g.gender} onValueChange={(v) => updateNewGuest(g.key, { gender: v as Gender })}>
                    <SelectTrigger id={`ng-gender-${g.key}`} className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="female">Female</SelectItem>
                      <SelectItem value="male">Male</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor={`ng-diet-${g.key}`}>Diet</Label>
                  <Select value={g.diet} onValueChange={(v) => updateNewGuest(g.key, { diet: v as Diet })}>
                    <SelectTrigger id={`ng-diet-${g.key}`} className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="eats_all">Eats all</SelectItem>
                      <SelectItem value="vegetarian">Vegetarian</SelectItem>
                      <SelectItem value="vegan">Vegan</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            ))}

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="self-start"
              onClick={() =>
                setNewGuests((prev) => [...prev, { key: Date.now(), name: '', email: '', gender: 'female', diet: 'eats_all' }])
              }
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Create new guest
            </Button>
          </fieldset>

          <fieldset className="grid gap-4 sm:grid-cols-2">
            <legend className="mb-3 text-sm font-medium text-foreground">Meal plans and activities</legend>
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">Meal plans</span>
              <ChipPicker
                label="Meal plans"
                placeholder="Add a meal plan"
                emptyText="No meal plans available"
                options={options.mealPlans.map((m) => ({ id: m.id, label: m.name }))}
                selected={mealPlanIds.map((id) => ({ id, label: options.mealPlans.find((m) => m.id === id)?.name ?? '' }))}
                onAdd={(id) => setMealPlanIds((prev) => [...prev, id])}
                onRemove={(id) => setMealPlanIds((prev) => prev.filter((m) => m !== id))}
              />
            </div>
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">Activities</span>
              <ChipPicker
                label="Activities"
                placeholder="Add an activity"
                emptyText={arrival && departure ? 'No activities during this stay' : 'Pick dates first'}
                options={inRangeActivities.map((a) => ({ id: a.id, label: formatActivity(a) }))}
                selected={activityIds.flatMap((id) => {
                  const a = inRangeActivities.find((x) => x.id === id)
                  return a ? [{ id, label: formatActivity(a) }] : []
                })}
                onAdd={(id) => setActivityIds((prev) => [...prev, id])}
                onRemove={(id) => setActivityIds((prev) => prev.filter((a) => a !== id))}
              />
            </div>
          </fieldset>

          <div className="flex flex-col gap-2">
            <Label htmlFor="res-notes">Notes</Label>
            <Textarea id="res-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>

          <section aria-label="Bill split preview" className="rounded-md bg-muted p-4">
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-sm text-muted-foreground">
                {nights} night{nights === 1 ? '' : 's'} × {formatMoney(rate)}
              </span>
              <span className="font-medium text-foreground">{formatMoney(total)}</span>
            </div>
            {guestNames.length > 0 ? (
              <ul className="mt-3 flex flex-col gap-1 border-t border-border pt-3 text-sm">
                {guestNames.map((name, i) => (
                  <li key={`${name}-${i}`} className="flex justify-between gap-4">
                    <span className="truncate">{name}</span>
                    <span className="tabular-nums">{formatMoney(shares[i] ?? 0)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">Add guests to see how the room is split.</p>
            )}
          </section>

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create reservation
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
