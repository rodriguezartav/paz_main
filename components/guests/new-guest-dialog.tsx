'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, UserPlus } from 'lucide-react'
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
import { createGuestAction } from '@/app/(operations)/guests/actions'
import type { Diet, Gender, GuestType } from '@/lib/types'

const DEFAULT_CHECK_IN = '15:00'
const DEFAULT_CHECK_OUT = '11:00'

export function NewGuestDialog() {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const [gender, setGender] = useState<Gender>('female')
  const [diet, setDiet] = useState<Diet>('eats_all')
  const [guestType, setGuestType] = useState<GuestType>('resident')

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)
    const form = new FormData(e.currentTarget)
    const text = (key: string) => String(form.get(key) ?? '').trim()
    const num = (key: string) => (text(key) === '' ? null : Number(text(key)))

    startTransition(async () => {
      const result = await createGuestAction({
        name: text('name'),
        email: text('email'),
        whatsapp: text('whatsapp'),
        nationality: text('nationality'),
        age: num('age'),
        gender,
        diet,
        guest_type: guestType,
        arrival_date: text('arrival_date'),
        departure_date: text('departure_date'),
        check_in_time: text('check_in_time'),
        check_out_time: text('check_out_time'),
        nightly_rate: num('nightly_rate'),
        notes: text('notes'),
      })

      if (!result.ok) {
        setError(result.error)
        return
      }
      setOpen(false)
      router.push(`/guests/${result.id}`)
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
          <UserPlus className="mr-2 h-4 w-4" />
          New Guest
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>New Guest</DialogTitle>
          <DialogDescription>Add a guest and set their stay dates and times.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2 sm:col-span-2">
              <Label htmlFor="ng-name">Full name *</Label>
              <Input id="ng-name" name="name" required autoComplete="off" />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="ng-email">Email *</Label>
              <Input id="ng-email" name="email" type="email" required autoComplete="off" />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="ng-whatsapp">WhatsApp</Label>
              <Input id="ng-whatsapp" name="whatsapp" type="tel" />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="ng-nationality">Nationality</Label>
              <Input id="ng-nationality" name="nationality" />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="ng-age">Age</Label>
              <Input id="ng-age" name="age" type="number" min={0} max={120} />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="ng-gender">Gender</Label>
              <Select value={gender} onValueChange={(v) => setGender(v as Gender)}>
                <SelectTrigger id="ng-gender">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="female">Female</SelectItem>
                  <SelectItem value="male">Male</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="ng-diet">Diet</Label>
              <Select value={diet} onValueChange={(v) => setDiet(v as Diet)}>
                <SelectTrigger id="ng-diet">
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

          <fieldset className="grid gap-4 rounded-lg border border-border p-4 sm:grid-cols-2">
            <legend className="px-1 text-sm font-medium text-foreground">Stay</legend>
            <div className="flex flex-col gap-2">
              <Label htmlFor="ng-arrival">Check-in date *</Label>
              <Input id="ng-arrival" name="arrival_date" type="date" required />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="ng-check-in-time">Check-in time *</Label>
              <Input id="ng-check-in-time" name="check_in_time" type="time" defaultValue={DEFAULT_CHECK_IN} required />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="ng-departure">Check-out date *</Label>
              <Input id="ng-departure" name="departure_date" type="date" required />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="ng-check-out-time">Check-out time *</Label>
              <Input id="ng-check-out-time" name="check_out_time" type="time" defaultValue={DEFAULT_CHECK_OUT} required />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="ng-type">Guest type</Label>
              <Select value={guestType} onValueChange={(v) => setGuestType(v as GuestType)}>
                <SelectTrigger id="ng-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="resident">Long stay</SelectItem>
                  <SelectItem value="volunteer">Volunteer</SelectItem>
                  <SelectItem value="retreat">Retreat</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="ng-rate">Nightly rate (USD)</Label>
              <Input id="ng-rate" name="nightly_rate" type="number" min={0} step="0.01" />
            </div>
          </fieldset>

          <div className="flex flex-col gap-2">
            <Label htmlFor="ng-notes">Notes</Label>
            <Textarea id="ng-notes" name="notes" rows={3} />
          </div>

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
              Create Guest
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
