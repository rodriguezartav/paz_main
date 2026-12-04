export function buildMealsApiDocs(baseUrl: string): string {
  const api = `${baseUrl}/api/v1`

  return `# Paz Kitchen API: Daily Meal Plans & Meal Calendar (v1)

You are helping the Paz kitchen plan meals. Read this whole document before making calls.

- **Daily meal plans** are reusable templates for one day (breakfast, brunch, dinner), each with a list of recipes.
- The **meal calendar** is the actual schedule: each date can be planned from a daily meal plan
  (its recipes are copied onto that date) and then adjusted for that day only, including headcounts.

- Base URL: \`${api}\`
- Format: JSON over HTTPS.
- This document is always available as markdown at \`${api}/meals/docs\`.
- Recipes are managed separately; see \`${api}/recipes/docs\`. Use \`GET /recipes\` to find recipe ids and names.
- Dates are \`YYYY-MM-DD\` in Costa Rica time. Deleting is not possible through the API.

## Authentication

Every endpoint in this document needs the API key. Send it in one of these headers:

\`\`\`
Authorization: Bearer <PAZ_API_KEY>
X-API-Key: <PAZ_API_KEY>
\`\`\`

## Recipe assignments (shared by plans and calendar days)

Every meal (\`breakfast\`, \`brunch\`, \`dinner\`) holds a list of recipe assignments. When you send one:

| Field | Required | Notes |
| --- | --- | --- |
| \`recipe_id\` | one of the two | Recipe uuid |
| \`recipe_name\` | one of the two | Exact recipe name (case-insensitive) |
| \`role\` | no | \`main\` \\| \`side\` \\| \`salad\` \\| \`sauce\` \\| \`protein\` \\| \`base\` \\| \`vegetarian_alternative\` \\| \`vegan_alternative\` \\| \`extra\`. Defaults to the recipe's own \`type\` (or \`extra\`). |
| \`serving_target\` | no | Who eats it: \`everyone\` (default) \\| \`eats_all\` \\| \`vegetarian\` \\| \`vegan\` \\| \`vegetarian_and_vegan\` \\| \`custom\` |
| \`notes\` | no | Free text |

Send meals as an object: \`{ "brunch": [ ... ], "dinner": [ ... ] }\`.
**Each meal you include replaces that meal's whole recipe list.** Meals you leave out are not touched.
Send \`[]\` to empty a meal. Breakfast is usually the same every day; when changing a breakfast, keep the
standard breakfast recipes the kitchen already uses (read an existing plan first).

Responses list assignments like this:

\`\`\`json
{ "assignment_id": "…", "recipe_id": "…", "name": "Lasaña Boloñesa", "english_name": "Lasagna bolognese", "recipe_type": "main", "role": "main", "serving_target": "everyone", "notes": null }
\`\`\`

## Daily meal plans

**Meal plan object**

\`\`\`json
{
  "id": "uuid",
  "name": "Arroz con pollo / Lasaña de berenjena",
  "english_name": "Chicken and rice / Eggplant lasagna",
  "description": null,
  "active": true,
  "meals": {
    "breakfast": { "notes": null, "prep_day_offset": 0, "recipes": [ ... ] },
    "brunch":    { "notes": null, "prep_day_offset": 0, "recipes": [ ... ] },
    "dinner":    { "notes": null, "prep_day_offset": 0, "recipes": [ ... ] }
  },
  "created_at": "…", "updated_at": "…"
}
\`\`\`

**Naming:** if you do not send a \`name\`, the plan is named automatically after the main dishes of
brunch and dinner, and renamed when you change its meals. Sending a \`name\` keeps it. Renaming a
recipe never renames plans. \`english_name\` is read-only and always built from the English names of
those same dishes (falling back to the Spanish name when a recipe has no English name).

### GET /meal-plans

Lists plans. Query params (all optional):

| Param | Notes |
| --- | --- |
| \`q\` | Text search in name and description |
| \`active\` | \`true\` or \`false\` |
| \`recipe_id\` | Only plans that use this recipe |

Returns \`{ "meal_plans": [ ... ], "count": n }\`.

### GET /meal-plans/{id}

Returns \`{ "meal_plan": { ... } }\`.

### POST /meal-plans

Creates a plan. Body fields: \`name\`, \`description\`, \`active\` (default \`true\`), \`meals\`. All optional.
Returns \`201\` with \`{ "meal_plan": { ... } }\`.

\`\`\`bash
curl -X POST "${api}/meal-plans" \\
  -H "Authorization: Bearer $PAZ_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "meals": {
      "breakfast": [{ "recipe_name": "Frutas Desayuno" }, { "recipe_name": "Granos & Yogurt Desayuno" }],
      "brunch": [{ "recipe_name": "Gallo pinto", "role": "main" }, { "recipe_name": "Ensalada verde", "role": "salad" }],
      "dinner": [{ "recipe_name": "Curry de garbanzos", "role": "main" }, { "recipe_name": "Arroz blanco", "role": "side" }]
    }
  }'
\`\`\`

### PATCH /meal-plans/{id}

Updates any of \`name\`, \`description\`, \`active\`, \`meals\`. Send at least one field.
Changing a plan does **not** change days already on the calendar; re-plan those days with
\`PUT /meal-calendar/{date}\` if needed.

### DELETE /meal-plans/{id}

Permanently deletes the plan **and every meal calendar day that was planned with it**.
Days built by hand or from other plans are not affected. Always confirm with the user first.

\`\`\`json
{ "deleted": true, "id": "uuid", "removed_calendar_dates": ["2026-03-14", "2026-03-21"] }
\`\`\`

## Meal calendar

**Calendar day object**

\`\`\`json
{
  "date": "2026-03-14",
  "planned": true,
  "plan_id": "uuid",
  "meal_plan": { "id": "uuid", "name": "…", "english_name": "…" },
  "guests": 12,
  "meals": {
    "breakfast": {
      "time": "07:00",
      "headcount": { "eats_all": 8, "vegetarian": 3, "vegan": 1, "total": 12 },
      "expected_headcount": { "eats_all": 8, "vegetarian": 3, "vegan": 1, "total": 12 },
      "notes": null,
      "recipes": [ ... ]
    },
    "brunch": { ... },
    "dinner": { ... }
  }
}
\`\`\`

- \`planned: false\` means nothing is scheduled yet; \`headcount\` is then \`null\`.
- \`headcount\` is what the kitchen cooks for. \`expected_headcount\` is calculated from reservations
  (guests staying that day and their diets). Compare them to spot days that need adjusting.
- \`meal_plan\` is the plan the day was created from (or \`null\` if built by hand).
- \`time\` is the service time (HH:MM, Costa Rica): breakfast \`07:00\`, brunch \`11:30\`, dinner \`18:00\`.

### GET /meal-calendar

Query params: \`start\` (default today), \`end\` (default start + 13 days). At most 62 days per call.
Returns \`{ "start": "…", "end": "…", "planned_days": n, "days": [ ... ] }\` with one entry per date, planned or not.

\`\`\`bash
curl "${api}/meal-calendar?start=2026-03-14&end=2026-03-20" -H "Authorization: Bearer $PAZ_API_KEY"
\`\`\`

### GET /meal-calendar/{date}

Returns \`{ "day": { ... } }\`.

### PUT /meal-calendar/{date}

Plans (or re-plans) a date. **Replaces whatever was planned on that date.**

| Field | Notes |
| --- | --- |
| \`meal_plan_id\` | Copy recipes from this daily meal plan. Omit or \`null\` to start empty. |
| \`meals\` | Optional. Overrides the recipes of the meals you include, after copying the plan. |

Headcounts are filled automatically from reservations.

\`\`\`bash
curl -X PUT "${api}/meal-calendar/2026-03-14" \\
  -H "Authorization: Bearer $PAZ_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{ "meal_plan_id": "PLAN_UUID" }'
\`\`\`

### PATCH /meal-calendar/{date}

Adjusts an already planned date (404 if not planned yet; use PUT first). Send \`meals\` and/or \`headcounts\`.

\`\`\`json
{
  "meals": { "dinner": [{ "recipe_name": "Pescado al ajillo", "role": "main" }] },
  "headcounts": { "dinner": { "eats_all": 10, "vegetarian": 2, "vegan": 0 } }
}
\`\`\`

Each headcount must include all three numbers (\`eats_all\`, \`vegetarian\`, \`vegan\`, integers 0–500).
Only this date changes; the daily meal plan it came from stays the same.

### DELETE /meal-calendar/{date}

Clears the plan for one date (404 if the date has no plan). The daily meal plan it came
from is not changed. Confirm with the user first.

\`\`\`json
{ "deleted": true, "date": "2026-03-14" }
\`\`\`

## Public menu

### GET /menu

Read-only, publish-ready menu for external systems (website, screens, apps). Always live: it reads
the meal calendar on every request (\`Cache-Control: no-store\`). Excludes headcounts and kitchen data.

Query: \`start\` (YYYY-MM-DD, default today in Costa Rica), \`days\` (1–31, default **8**).

\`\`\`bash
curl "${api}/menu" -H "Authorization: Bearer $PAZ_API_KEY"
\`\`\`

\`\`\`json
{
  "start": "2026-03-14", "end": "2026-03-21", "generated_at": "2026-03-14T12:00:00.000Z",
  "days": [{
    "date": "2026-03-14", "weekday": "Saturday", "published": true,
    "name": "Gallo pinto / Casado", "english_name": "Rice and beans / Plate of the day",
    "meals": {
      "breakfast": { "time": "07:00", "notes": null, "dishes": [] },
      "brunch": { "time": "11:30", "notes": null, "dishes": [] },
      "dinner": { "time": "18:00", "notes": null, "dishes": [{
        "recipe_id": "uuid", "name": "Casado", "english_name": "Plate of the day",
        "description": null, "type": "main", "role": "main", "serving_target": "everyone",
        "vegetarian": false, "vegan": false
      }] }
    }
  }]
}
\`\`\`

\`published: false\` means the date has not been planned yet. A full integration guide for website
developers is at \`${api}/menu/docs\` (no key needed to read it).

## Shopping list

### GET /shopping-list

Read-only. Calculates what to buy for a date range, exactly like the **Shopping List** page:

- Recipe ingredients for every calendar meal whose prep date (meal date minus \`prep_day_offset\`)
  falls in the range, multiplied by that meal's headcount.
- Per-person ingredients for each day in the range (busiest meal of the day, or the guest count if nothing is planned).
- Weekly ingredients, added once.
- Minus what is in stock. Only items with \`to_buy > 0\` are returned.

Query params: \`start\` (default today), \`end\` (default start + 6 days), \`breakdown=true\` to include
where each amount came from. At most 62 days per call.

\`\`\`bash
curl "${api}/shopping-list?start=2026-03-14&end=2026-03-20" -H "Authorization: Bearer $PAZ_API_KEY"
\`\`\`

\`\`\`json
{
  "start": "2026-03-14",
  "end": "2026-03-20",
  "generated_at": "2026-03-13T18:00:00.000Z",
  "item_count": 1,
  "items": [
    {
      "ingredient_id": "uuid",
      "name": "Arroz",
      "type": "grain",
      "measurement": "g",
      "recipe_amount": 4800,
      "per_person_amount": 0,
      "weekly_amount": 0,
      "total_needed": 4800,
      "in_stock": 1000,
      "to_buy": 3800
    }
  ]
}
\`\`\`

With \`breakdown=true\`, each item also has
\`breakdown: { recipes: [{ name, amount }], per_person_days: [{ date, people, amount }], weekly }\`.
Amounts use the ingredient's \`measurement\` unit.

## Errors

\`\`\`json
{ "error": { "code": "UNKNOWN_RECIPE", "message": "Some recipes do not exist...", "details": { "unknown": ["Pollo asado"] } } }
\`\`\`

| HTTP | code | Meaning / what to do |
| --- | --- | --- |
| 400 | \`INVALID_INPUT\` | Bad body, date, or query. \`details.fieldErrors\` says which field. |
| 401 | \`UNAUTHORIZED\` | Missing or wrong API key |
| 404 | \`NOT_FOUND\` | Meal plan not found, or the date is not planned yet (PATCH) |
| 422 | \`UNKNOWN_RECIPE\` | \`details.unknown\` lists recipe names/ids not found. Look them up with \`GET /recipes?q=…\`. |
| 503 | \`NOT_CONFIGURED\` | The API key is not configured on the server |
| 500 | \`INTERNAL_ERROR\` | Unexpected error; retry once, then report it |

## Guidelines for the assistant

- Always confirm with the user before re-planning a date (PUT) or changing a meal plan; both replace recipe lists.
- Read the current state first (\`GET\`) and send back the full recipe list for any meal you change.
- Balance each meal: usually one \`main\` plus sides/salad, and a vegetarian or vegan alternative
  when the day's headcount includes those diets.
- Changes appear immediately in the Paz app under **Meal Planner** and **Meal Calendar**, and flow into the shopping list.
`
}
