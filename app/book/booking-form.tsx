'use client'

import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Loader2 } from 'lucide-react'
import { checkAvailabilityAction, createBookingAction, type RoomTypeOption, type BookingResult } from './actions'

const ROOM_LABELS: Record<string, string> = {
  private: 'Private room',
  double: 'Shared room (2 beds)',
  triple: 'Shared room (3 beds)',
  quad: 'Shared room (4 beds)',
}

function formatMoney(amount: number, currency: string) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount)
}

export function BookingForm() {
  const [arrival, setArrival] = useState('')
  const [departure, setDeparture] = useState('')
  const [options, setOptions] = useState<RoomTypeOption[] | null>(null)
  const [nights, setNights] = useState(0)
  const [roomType, setRoomType] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [booked, setBooked] = useState<Extract<BookingResult, { ok: true }> | null>(null)
  const [checking, startChecking] = useTransition()
  const [submitting, startSubmitting] = useTransition()

  const resetAvailability = () => {
    setOptions(null)
    setRoomType('')
  }

  const handleCheck = () => {
    setError(null)
    startChecking(async () => {
      const result = await checkAvailabilityAction(arrival, departure)
      if (!result.ok) {
        setError(result.message)
        setOptions(null)
        return
      }
      setNights(result.nights)
      setOptions(result.options)
      const firstAvailable = result.options.find((o) => o.available_beds > 0)
      setRoomType(firstAvailable?.room_type || '')
    })
  }

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    const form = new FormData(event.currentTarget)
    const ageValue = form.get('age')?.toString().trim()

    startSubmitting(async () => {
      const result = await createBookingAction({
        name: form.get('name'),
        email: form.get('email'),
        gender: form.get('gender'),
        diet: form.get('diet') || 'eats_all',
        whatsapp: form.get('whatsapp') || null,
        nationality: form.get('nationality') || null,
        age: ageValue ? Number(ageValue) : null,
        notes: form.get('notes') || null,
        arrival_date: arrival,
        departure_date: departure,
        room_type: roomType,
      })
      if (result.ok) setBooked(result)
      else setError(result.message)
    })
  }

  if (booked) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="font-serif text-2xl">Thank you, {booked.name}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 leading-relaxed text-muted-foreground">
          <p>
            Your stay from <span className="text-foreground">{booked.arrival}</span> to{' '}
            <span className="text-foreground">{booked.departure}</span> in{' '}
            <span className="text-foreground">{booked.room}</span> is reserved.
          </p>
          <p>
            Estimated total: <span className="text-foreground">{formatMoney(booked.total, booked.currency)}</span>. We&apos;ll
            contact you by email to confirm the details.
          </p>
        </CardContent>
      </Card>
    )
  }

  const selected = options?.find((o) => o.room_type === roomType)

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">1. Dates</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="arrival">Arrival</Label>
              <Input
                id="arrival"
                type="date"
                required
                value={arrival}
                onChange={(e) => {
                  setArrival(e.target.value)
                  resetAvailability()
                }}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="departure">Departure</Label>
              <Input
                id="departure"
                type="date"
                required
                min={arrival || undefined}
                value={departure}
                onChange={(e) => {
                  setDeparture(e.target.value)
                  resetAvailability()
                }}
              />
            </div>
          </div>
          <Button type="button" variant="outline" onClick={handleCheck} disabled={!arrival || !departure || checking}>
            {checking && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Check availability
          </Button>
        </CardContent>
      </Card>

      {options && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              2. Room <span className="font-normal text-muted-foreground">({nights} {nights === 1 ? 'night' : 'nights'})</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {options.length === 0 ? (
              <p className="text-muted-foreground">No rates are set up for these dates. Please contact us directly.</p>
            ) : (
              <RadioGroup value={roomType} onValueChange={setRoomType} className="flex flex-col gap-3">
                {options.map((option) => {
                  const soldOut = option.available_beds === 0
                  const id = `room-${option.room_type}`
                  return (
                    <Label
                      key={option.room_type}
                      htmlFor={id}
                      className={`flex items-center justify-between gap-4 rounded-md border border-border p-4 ${
                        soldOut ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:bg-muted'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <RadioGroupItem id={id} value={option.room_type} disabled={soldOut} />
                        <span className="flex flex-col gap-1">
                          <span className="font-medium text-foreground">{ROOM_LABELS[option.room_type]}</span>
                          <span className="text-sm font-normal text-muted-foreground">
                            {soldOut ? 'Fully booked' : `${option.available_beds} available`}
                          </span>
                        </span>
                      </span>
                      {option.quote && (
                        <span className="flex flex-col items-end gap-1">
                          <span className="font-medium text-foreground">
                            {formatMoney(option.quote.total_cost, option.quote.currency)}
                          </span>
                          <span className="text-sm font-normal text-muted-foreground">
                            {formatMoney(option.quote.final_nightly_rate, option.quote.currency)} / night
                          </span>
                        </span>
                      )}
                    </Label>
                  )
                })}
              </RadioGroup>
            )}
          </CardContent>
        </Card>
      )}

      {selected && selected.available_beds > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">3. About you</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label htmlFor="name">Full name</Label>
                <Input id="name" name="name" required maxLength={200} autoComplete="name" />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" name="email" type="email" required maxLength={320} autoComplete="email" />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="whatsapp">WhatsApp</Label>
                <Input id="whatsapp" name="whatsapp" type="tel" maxLength={50} autoComplete="tel" />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="nationality">Nationality</Label>
                <Input id="nationality" name="nationality" maxLength={100} />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="gender">Gender</Label>
                <Select name="gender" required>
                  <SelectTrigger id="gender">
                    <SelectValue placeholder="Select" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="female">Female</SelectItem>
                    <SelectItem value="male">Male</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="age">Age</Label>
                <Input id="age" name="age" type="number" min={0} max={120} inputMode="numeric" />
              </div>
              <div className="flex flex-col gap-2 sm:col-span-2">
                <Label htmlFor="diet">Diet</Label>
                <Select name="diet" defaultValue="eats_all">
                  <SelectTrigger id="diet">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="eats_all">Eats everything</SelectItem>
                    <SelectItem value="vegetarian">Vegetarian</SelectItem>
                    <SelectItem value="vegan">Vegan</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="notes">Anything we should know?</Label>
              <Textarea id="notes" name="notes" maxLength={2000} rows={3} />
            </div>
          </CardContent>
        </Card>
      )}

      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {selected && selected.available_beds > 0 && (
        <Button type="submit" size="lg" disabled={submitting}>
          {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Book {ROOM_LABELS[selected.room_type].toLowerCase()}
          {selected.quote && ` — ${formatMoney(selected.quote.total_cost, selected.quote.currency)}`}
        </Button>
      )}
    </form>
  )
}
