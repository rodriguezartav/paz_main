export function buildMenuApiDocs(baseUrl: string): string {
  const api = `${baseUrl}/api/v1`

  return `# Paz Menu API (v1)

Live, read-only menu for the next days, made for publishing on the website, screens, or apps.
Every response reads the kitchen calendar directly, so changes made by the kitchen show up immediately.

- Endpoint: \`GET ${api}/menu\`
- This guide: \`GET ${api}/menu/docs\` (markdown, no key needed)
- Format: JSON. Dates are \`YYYY-MM-DD\` and times \`HH:MM\`, both in Costa Rica time (UTC-6).
- CORS is open, but the API key is secret: **call it from your server, never from browser code.**

## Authentication

Send the API key in one of these headers:

\`\`\`
Authorization: Bearer <PAZ_API_KEY>
X-API-Key: <PAZ_API_KEY>
\`\`\`

A missing or wrong key returns \`401\`.

## Request

| Query param | Default | Notes |
| --- | --- | --- |
| \`start\` | today (Costa Rica) | First date, \`YYYY-MM-DD\` |
| \`days\` | \`8\` | Number of days, 1–31 |

\`\`\`bash
curl "${api}/menu" -H "Authorization: Bearer $PAZ_API_KEY"
curl "${api}/menu?start=2026-03-14&days=3" -H "Authorization: Bearer $PAZ_API_KEY"
\`\`\`

## Response

\`\`\`json
{
  "start": "2026-03-14",
  "end": "2026-03-21",
  "generated_at": "2026-03-14T12:00:00.000Z",
  "days": [
    {
      "date": "2026-03-14",
      "weekday": "Saturday",
      "published": true,
      "name": "Gallo pinto / Curry de garbanzos",
      "english_name": "Rice and beans / Chickpea curry",
      "meals": {
        "breakfast": { "time": "07:00", "notes": null, "dishes": [ ... ] },
        "brunch":    { "time": "11:30", "notes": null, "dishes": [ ... ] },
        "dinner":    { "time": "18:00", "notes": null, "dishes": [
          {
            "recipe_id": "uuid",
            "name": "Curry de garbanzos",
            "english_name": "Chickpea curry",
            "description": "Coconut curry with rice",
            "type": "main",
            "role": "main",
            "serving_target": "everyone",
            "vegetarian": true,
            "vegan": true
          }
        ] }
      }
    }
  ]
}
\`\`\`

There is always one entry per date in the range, in order, with meals in the order
\`breakfast\`, \`brunch\`, \`dinner\`.

### Day fields

| Field | Notes |
| --- | --- |
| \`published\` | \`false\` when the kitchen has not planned that date yet. Show "Menu coming soon" instead of empty meals. |
| \`name\` / \`english_name\` | Short title for the day (lead brunch and dinner dishes). \`null\` when the day was built by hand. |

### Meal fields

| Field | Notes |
| --- | --- |
| \`time\` | Service time: breakfast \`07:00\`, brunch \`11:30\`, dinner \`18:00\` |
| \`notes\` | Optional note from the kitchen, or \`null\` |
| \`dishes\` | Dishes served, may be empty |

### Dish fields

| Field | Notes |
| --- | --- |
| \`name\` | Spanish name (always set) |
| \`english_name\` | English name, or \`null\` if not translated yet: fall back to \`name\` |
| \`description\` | Optional, may be \`null\` |
| \`role\` | \`main\`, \`side\`, \`salad\`, \`sauce\`, \`protein\`, \`base\`, \`vegetarian_alternative\`, \`vegan_alternative\`, \`extra\` |
| \`serving_target\` | Who the dish is for: \`everyone\`, \`eats_all\` (non-vegetarians), \`vegetarian\`, \`vegan\`, \`vegetarian_and_vegan\`, \`custom\` |
| \`vegetarian\` / \`vegan\` | Whether the recipe itself is suitable, use these for diet badges |

## Displaying it

1. Pick the language: \`english_name ?? name\` for English, \`name\` for Spanish.
2. Lead each meal with its \`main\` dishes, then \`protein\`, \`side\`, \`salad\`, \`base\`, \`sauce\`, \`extra\`.
3. Show \`vegetarian_alternative\` / \`vegan_alternative\` dishes as "Vegetarian option" / "Vegan option".
4. Skip meals with no dishes, and show unpublished days as "coming soon".

## Caching

Responses are sent with \`Cache-Control: no-store\`. For a public website, cache on your server for
1–5 minutes (or use ISR / revalidate) rather than calling on every page view.

\`\`\`ts
// Next.js server component example
const res = await fetch("${api}/menu", {
  headers: { Authorization: \`Bearer \${process.env.PAZ_API_KEY}\` },
  next: { revalidate: 300 },
})
const { days } = await res.json()
\`\`\`

## Errors

\`\`\`json
{ "error": { "code": "INVALID_INPUT", "message": "days must be an integer between 1 and 31." } }
\`\`\`

| Status | Code | When |
| --- | --- | --- |
| 400 | \`INVALID_INPUT\` | Bad \`start\` or \`days\` |
| 401 | \`UNAUTHORIZED\` | Missing or wrong API key |
| 500 | \`INTERNAL_ERROR\` | Retry later |
`
}
