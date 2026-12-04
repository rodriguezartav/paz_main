export function buildBookingDocs(baseUrl: string): string {
  const api = `${baseUrl}/api/v1`

  return `# Paz website booking guide

How to build a booking flow on the public Paz website (or any partner site) using the Paz API.
It covers whole-room reservations with **meal plans** and **activity plans**, which the website
must always load from the API — never hard-code plan names or prices.

- Base URL: \`${api}\`
- This guide as markdown: \`${api}/booking/docs\`. Full reference: \`${api}/docs\`.
- Index of all docs: \`${baseUrl}/llms.txt\`. Everything in one file: \`${baseUrl}/llms-full.txt\`.

## Concepts

- **Room reservation**: books a whole room for 1–20 guests for \`[arrival_date, departure_date)\`.
  A guest can arrive on the day another reservation departs.
- **Room price**: each room has a \`nightly_rate\`. \`room_total = nights * nightly_rate\`, split evenly
  into one bill per guest (cents are distributed so the shares add up exactly).
- **Meal plan** (\`category: "meal_plan"\`) and **activity plan** (\`category: "activity_plan"\`):
  optional add-ons billed **per guest**. \`price_unit: "per_night"\` → \`unit_price * nights\`;
  \`price_unit: "per_stay"\` → \`unit_price\` once. A reservation can have one meal plan and one
  activity plan; more plans can be added later.
- **Bills**: every guest gets one room bill plus one bill per plan. All start \`unpaid\`.
- **Currency**: USD. Dates: \`YYYY-MM-DD\`, Costa Rica time.

## Which endpoints need the API key

| Step | Endpoint | Auth |
| --- | --- | --- |
| Load meal & activity plans | \`GET /plans\` | Public |
| Search rooms for dates | \`GET /rooms?arrival_date&departure_date\` | Public |
| Price the booking | \`GET /room-reservations/quote\` | Public |
| Create the booking | \`POST /room-reservations\` | **API key, server only** |
| Read a booking | \`GET /room-reservations/{id}\` | **API key, server only** |
| Add a plan later | \`POST /room-reservations/{id}/items\` | **API key, server only** |

Public endpoints can be called from the browser. Anything with the key must run on the website's
server (Route Handler / Server Action) with \`PAZ_API_KEY\` in an environment variable:

\`\`\`
Authorization: Bearer <PAZ_API_KEY>
\`\`\`

## 1. Load the plans

Fetch on every page load (or cache for a few minutes). Plans and prices are edited by staff in the
Paz app and the website must reflect them.

\`\`\`bash
curl "${api}/plans"            # all active plans
curl "${api}/plans?category=meal_plan"
\`\`\`

\`\`\`json
{
  "count": 3,
  "meal_plans": [
    { "id": "…", "category": "meal_plan", "code": "full_board", "name": "Pensión completa", "english_name": "Full board",
      "description": "Breakfast, brunch and dinner", "default_price": 25, "price_unit": "per_night", "currency": "USD" }
  ],
  "activity_plans": [
    { "id": "…", "category": "activity_plan", "code": "surf", "name": "Surf", "english_name": "Surf lessons",
      "description": null, "default_price": 120, "price_unit": "per_stay", "currency": "USD" }
  ],
  "plans": [ "…both lists combined…" ]
}
\`\`\`

Use \`code\` (stable) to reference a plan when booking. Show \`english_name\` (fallback \`name\`),
\`description\`, and the price with its unit ("$25 / night" or "$120 / stay").

## 2. Find available rooms

\`\`\`bash
curl "${api}/rooms?arrival_date=2026-12-01&departure_date=2026-12-08"
\`\`\`

Each room includes:

| Field | Meaning |
| --- | --- |
| \`nightly_rate\` | Whole-room price per night |
| \`is_bookable\` | Room can be booked as a whole room |
| \`room_available\` | Bookable **and** free for the requested dates — only offer these |
| \`total_beds\` | Use as the maximum number of guests to suggest |

Filter on the client: \`rooms.filter(r => r.room_available)\`.

## 3. Show the price

\`\`\`bash
curl "${api}/room-reservations/quote?room_id=6f1c…&arrival_date=2026-12-01&departure_date=2026-12-08&guests=2&meal_plan=full_board&activity_plan=surf"
\`\`\`

| Param | Required | Notes |
| --- | --- | --- |
| \`room_id\` | yes | uuid |
| \`arrival_date\`, \`departure_date\` | yes | departure after arrival |
| \`guests\` | no | 1–20, default 1 |
| \`meal_plan\`, \`activity_plan\` | no | plan \`code\` |

\`\`\`json
{
  "room": { "id": "6f1c…", "name": "Jungle Room", "room_type": "double" },
  "arrival_date": "2026-12-01",
  "departure_date": "2026-12-08",
  "available": true,
  "quote": {
    "currency": "USD",
    "nights": 7,
    "guests": 2,
    "nightly_rate": 90,
    "room_total": 630,
    "room_share_per_guest": [315, 315],
    "plans": [
      { "category": "meal_plan", "code": "full_board", "name": "Pensión completa", "price_unit": "per_night",
        "unit_price": 25, "quantity": 7, "per_guest": 175, "total": 350 },
      { "category": "activity_plan", "code": "surf", "name": "Surf", "price_unit": "per_stay",
        "unit_price": 120, "quantity": 1, "per_guest": 120, "total": 240 }
    ],
    "plans_total": 590,
    "total": 1220
  }
}
\`\`\`

If \`available\` is \`false\`, ask the user to choose other dates or another room.

## 4. Create the booking (server only)

\`\`\`bash
curl -X POST "${api}/room-reservations" \\
  -H "Authorization: Bearer $PAZ_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "room_id": "6f1c…",
    "arrival_date": "2026-12-01",
    "departure_date": "2026-12-08",
    "new_guests": [
      { "name": "Ana Rojas", "email": "ana@example.com", "gender": "female", "diet": "vegetarian", "whatsapp": "+50688887777", "nationality": "CR" },
      { "name": "Luis Mora", "email": "luis@example.com", "gender": "male" }
    ],
    "meal_plan": { "code": "full_board" },
    "activity_plan": { "code": "surf" },
    "notes": "Booked on website"
  }'
\`\`\`

Guest fields: \`name\`, \`email\`, \`gender\` (\`female\` | \`male\`) required; \`diet\` (\`eats_all\` default |
\`vegetarian\` | \`vegan\`), \`whatsapp\`, \`nationality\` optional. \`diet\` feeds the kitchen's meal counts.

**Price overrides** (staff tools, promotions, partner rates): \`nightly_rate\` overrides the room price,
and \`meal_plan.unit_price\` / \`activity_plan.unit_price\` override the plan price. A public website
should normally **omit** them so Paz's current prices apply — never take prices from the browser.

Response \`201\`:

\`\`\`json
{
  "reservation": {
    "id": "c0ffee…",
    "status": "confirmed",
    "room": { "id": "6f1c…", "name": "Jungle Room" },
    "arrival_date": "2026-12-01",
    "departure_date": "2026-12-08",
    "nightly_rate": 90,
    "total_cost": 630,
    "guests": [ { "id": "…", "name": "Ana Rojas", "email": "ana@example.com" } ],
    "items": [ { "category": "meal_plan", "name": "Pensión completa", "unit_price": 25, "quantity": 7, "total": 175, "guest_id": "…" } ],
    "bills": [ { "guest_id": "…", "description": "Jungle Room: 7 nights @ $90.00/night …", "total": 315, "status": "unpaid" } ]
  }
}
\`\`\`

The booking is all-or-nothing: if anything fails, nothing is saved.

## 5. Add a plan after booking (optional)

\`\`\`bash
curl -X POST "${api}/room-reservations/c0ffee…/items" \\
  -H "Authorization: Bearer $PAZ_API_KEY" -H "Content-Type: application/json" \\
  -d '{ "code": "yoga", "guest_ids": ["…"] }'
\`\`\`

\`guest_ids\` defaults to every guest in the reservation. Returns the updated reservation.

## Errors

\`{ "error": { "code": "…", "message": "…", "details"?: … } }\`

| HTTP | code | What the website should do |
| --- | --- | --- |
| 400 | \`INVALID_INPUT\` | Show \`details\` next to the form fields |
| 401 | \`UNAUTHORIZED\` | Server misconfigured — check \`PAZ_API_KEY\` |
| 404 | \`NOT_FOUND\` | Room or plan no longer exists — reload plans/rooms |
| 409 | \`CONFLICT\` | Room just got booked — refresh availability |
| 500 | \`INTERNAL_ERROR\` | Ask the user to try again |

## Next.js example (website)

\`\`\`ts
// lib/paz.ts — server-only
import 'server-only'
const BASE = process.env.PAZ_API_URL! // ${api}

async function paz<T>(path: string, init?: RequestInit & { auth?: boolean }): Promise<T> {
  const res = await fetch(\`\${BASE}\${path}\`, {
    ...init,
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.auth ? { Authorization: \`Bearer \${process.env.PAZ_API_KEY}\` } : {}),
    },
  })
  const data = await res.json()
  if (!res.ok) throw Object.assign(new Error(data?.error?.message ?? 'Paz API error'), { code: data?.error?.code })
  return data as T
}

export const getPlans = () => paz('/plans')
export const getRooms = (arrival: string, departure: string) =>
  paz(\`/rooms?arrival_date=\${arrival}&departure_date=\${departure}\`)
export const getQuote = (q: Record<string, string>) =>
  paz(\`/room-reservations/quote?\${new URLSearchParams(q)}\`)
export const bookRoom = (body: unknown) =>
  paz('/room-reservations', { method: 'POST', body: JSON.stringify(body), auth: true })
\`\`\`

\`\`\`ts
// app/book/actions.ts
'use server'
import { bookRoom } from '@/lib/paz'

export async function submitBooking(input: {
  roomId: string; arrival: string; departure: string
  guests: { name: string; email: string; gender: 'female' | 'male'; diet?: string }[]
  mealPlan?: string; activityPlan?: string
}) {
  return bookRoom({
    room_id: input.roomId,
    arrival_date: input.arrival,
    departure_date: input.departure,
    new_guests: input.guests,
    meal_plan: input.mealPlan ? { code: input.mealPlan } : null,
    activity_plan: input.activityPlan ? { code: input.activityPlan } : null,
    notes: 'Booked on website',
  })
}
\`\`\`
`
}
