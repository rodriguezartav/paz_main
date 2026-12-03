'use client'

import { useState } from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { GuestCard } from '@/components/guests/guest-card'
import { CheckInForm } from '@/components/guests/check-in-form'
import { PaymentCard } from '@/components/guests/payment-card'
import { NewGuestDialog } from '@/components/guests/new-guest-dialog'
import type { Guest, Payment } from '@/lib/types'

interface GuestsPageClientProps {
  guestsWithPayments: { guest: Guest; payment: Payment | null }[]
}

export function GuestsPageClient({ guestsWithPayments }: GuestsPageClientProps) {
  const [activeTab, setActiveTab] = useState('current')

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Guests</h1>
          <p className="text-muted-foreground">Manage guests and check-ins</p>
        </div>
        <NewGuestDialog />
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="bg-muted/50">
          <TabsTrigger value="current">Current Guests</TabsTrigger>
          <TabsTrigger value="checkin">Self-Service Check-In</TabsTrigger>
          <TabsTrigger value="payments">Payments</TabsTrigger>
        </TabsList>

        {/* Current Guests */}
        <TabsContent value="current" className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {guestsWithPayments.map(({ guest, payment }) => (
              <GuestCard 
                key={guest.id} 
                guest={guest} 
                payment={payment}
              />
            ))}
          </div>
        </TabsContent>

        {/* Self-Service Check-In */}
        <TabsContent value="checkin">
          <CheckInForm />
        </TabsContent>

        {/* Payments */}
        <TabsContent value="payments" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            {guestsWithPayments.map(({ guest, payment }) => {
              if (!payment) return null
              return (
                <PaymentCard 
                  key={guest.id} 
                  guest={guest} 
                  payment={payment}
                />
              )
            })}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
