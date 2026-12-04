export function buildRecipesApiDocs(baseUrl: string): string {
  const api = `${baseUrl}/api/v1`

  return `# Paz Kitchen API: Recipes & Ingredients (v1)

You are helping the Paz kitchen manage recipes. Read this whole document before making calls.
With this API you can **search and read recipes**, **create new recipes**, **edit recipes**, and
**read or create ingredients**. Deleting is not possible through the API.

- Base URL: \`${api}\`
- Format: JSON over HTTPS.
- This document is always available as markdown at \`${api}/recipes/docs\`.
- To plan which recipes are served each day (daily meal plans and the meal calendar), see \`${api}/meals/docs\`.
- Recipe names are usually in **Spanish** (\`name\`), with an optional English name (\`english_name\`).
  Write new recipe names in Spanish and put the English translation in \`english_name\`.

## Authentication

Every endpoint in this document needs the API key. Send it in one of these headers:

\`\`\`
Authorization: Bearer <PAZ_API_KEY>
X-API-Key: <PAZ_API_KEY>
\`\`\`

## Data model

**Recipe**

| Field | Type | Notes |
| --- | --- | --- |
| \`id\` | uuid | Read-only |
| \`name\` | string | Required, unique (case-insensitive). Spanish name. |
| \`english_name\` | string \\| null | English translation |
| \`description\` | string \\| null | Short description shown on the recipe card |
| \`notes\` | string \\| null | Preparation steps / kitchen notes |
| \`meal_type\` | \`breakfast\` \\| \`brunch\` \\| \`dinner\` | Which meal it is cooked for. Default \`dinner\` |
| \`type\` | \`main\` \\| \`side\` \\| \`salad\` \\| \`sauce\` \\| \`soup\` \\| \`dessert\` | Role on the plate. The kitchen mostly uses \`main\` and \`side\`. Default \`main\` |
| \`suitable_for_vegetarian\` | boolean | Default \`false\` |
| \`suitable_for_vegan\` | boolean | Default \`false\`. A vegan recipe should also be vegetarian. |
| \`is_breakfast\` | boolean | Defaults to \`true\` when \`meal_type\` is \`breakfast\` |
| \`vegetarian_option_id\` | uuid \\| null | Recipe served to vegetarians instead of this one. When a daily plan is assigned to a calendar day that has vegetarians, this recipe is added automatically as a \`vegetarian_alternative\`. |
| \`ingredients\` | array | See below |

**Recipe ingredient line** (inside \`recipe.ingredients\`)

| Field | Type | Notes |
| --- | --- | --- |
| \`ingredient_id\` | uuid | The ingredient |
| \`name\` | string | Ingredient name (read-only, returned for convenience) |
| \`ingredient_type\` | string | Ingredient category (read-only) |
| \`amount\` | number | Amount **per person (one serving)**. Up to 2 decimals, e.g. \`0.01\` |
| \`measurement\` | \`g\` \\| \`ml\` \\| \`unit\` \\| \`tbsp\` | Unit of \`amount\` |

Amounts are **per person**. The app multiplies them by the number of people eating to build the
shopping list, so never write totals for a whole group. Example: 120 g of rice per person →
\`{ "amount": 120, "measurement": "g" }\`. Only \`g\`, \`ml\`, \`unit\` and \`tbsp\` are accepted — never kg or l.
Prefer the ingredient's own \`measurement\` (from \`GET /ingredients\`) so shopping list totals add up.

**Ingredient**

| Field | Type | Notes |
| --- | --- | --- |
| \`id\` | uuid | |
| \`name\` | string | Unique (case-insensitive) |
| \`type\` | \`staple\` \\| \`protein\` \\| \`vegetable\` \\| \`fruit\` \\| \`condiment\` \\| \`dairy\` \\| \`cleaning\` \\| \`roots\` \\| \`other\` | |
| \`measurement\` | \`g\` \\| \`ml\` \\| \`unit\` \\| \`tbsp\` | Default unit for this ingredient |
| \`add_to_shopping_list_per_person\` | number \\| null | Extra amount added per person per week, regardless of recipes |
| \`add_to_shopping_list_per_week\` | number \\| null | Fixed amount added every week |

## Recommended workflow for creating a recipe

1. \`GET /ingredients\` once to learn the exact ingredient names and their measurements.
2. Check the recipe does not already exist: \`GET /recipes?q=<name>\`.
3. If an ingredient is missing, create it with \`POST /ingredients\` (confirm with the user first).
4. \`POST /recipes\` with ingredients referenced by \`ingredient_name\` (exact name, case-insensitive)
   or \`ingredient_id\`.
5. If you get \`422 UNKNOWN_INGREDIENT\`, the response lists the names that did not match. Fix the
   names using \`GET /ingredients?q=…\` or create them, then retry.
6. Show the user the created recipe (name, type, meal, per-person amounts).

## Endpoints

### GET /recipes

Lists recipes with their ingredients, ordered by name (max 500).

| Query | Description |
| --- | --- |
| \`q\` | Search in \`name\` and \`english_name\` (partial, case-insensitive) |
| \`meal_type\` | \`breakfast\`, \`brunch\` or \`dinner\` |
| \`type\` | \`main\`, \`side\`, \`salad\`, \`sauce\`, \`soup\`, \`dessert\` |
| \`vegetarian\` | \`true\` → only vegetarian-friendly recipes |
| \`vegan\` | \`true\` → only vegan-friendly recipes |

\`\`\`bash
curl "${api}/recipes?meal_type=dinner&type=main&vegan=true" \\
  -H "Authorization: Bearer $PAZ_API_KEY"
\`\`\`

\`\`\`json
{
  "count": 1,
  "recipes": [
    {
      "id": "3d5e...",
      "name": "Curry de Garbanzos",
      "english_name": "Chickpea Curry",
      "description": "Coconut chickpea curry",
      "notes": "Sofreír cebolla y ajo...",
      "meal_type": "dinner",
      "type": "main",
      "suitable_for_vegetarian": true,
      "suitable_for_vegan": true,
      "is_breakfast": false,
      "ingredients": [
        { "ingredient_id": "a1...", "name": "Garbanzos", "ingredient_type": "staple", "amount": 80, "measurement": "g" },
        { "ingredient_id": "a2...", "name": "Leche de coco", "ingredient_type": "staple", "amount": 50, "measurement": "ml" }
      ],
      "created_at": "2026-01-10T12:00:00Z",
      "updated_at": "2026-02-01T09:30:00Z"
    }
  ]
}
\`\`\`

### GET /recipes/{id}

Returns \`{ "recipe": { ... } }\` (same shape as above) or \`404\`.

### POST /recipes

Creates a recipe and its ingredient lines. Returns \`201\` with \`{ "recipe": { ... } }\`.

| Field | Required | Notes |
| --- | --- | --- |
| \`name\` | yes | Must not already exist |
| \`english_name\`, \`description\`, \`notes\` | no | |
| \`meal_type\` | no | Default \`dinner\` |
| \`type\` | no | Default \`main\` |
| \`suitable_for_vegetarian\`, \`suitable_for_vegan\`, \`is_breakfast\` | no | booleans |
| \`vegetarian_option_id\` | no | Recipe id, or \`null\` to unlink |
| \`ingredients\` | no | Array of \`{ ingredient_name \\| ingredient_id, amount, measurement? }\`. \`measurement\` defaults to the ingredient's own unit. The same ingredient listed twice with the same unit is summed. |

\`\`\`bash
curl -X POST "${api}/recipes" \\
  -H "Authorization: Bearer $PAZ_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "name": "Arroz con Vegetales",
    "english_name": "Vegetable Rice",
    "description": "Arroz salteado con vegetales de temporada",
    "notes": "1. Cocinar el arroz. 2. Saltear vegetales. 3. Mezclar.",
    "meal_type": "dinner",
    "type": "side",
    "suitable_for_vegetarian": true,
    "suitable_for_vegan": true,
    "ingredients": [
      { "ingredient_name": "Arroz", "amount": 80 },
      { "ingredient_name": "Zanahoria", "amount": 50, "measurement": "g" },
      { "ingredient_name": "Aceite", "amount": 1, "measurement": "tbsp" }
    ]
  }'
\`\`\`

### PATCH /recipes/{id}

Updates only the fields you send. Returns \`{ "recipe": { ... } }\`.

- Any recipe field from the table above can be sent.
- \`ingredients\`, when sent, **replaces the whole ingredient list**. To add or change one
  ingredient, first \`GET /recipes/{id}\`, edit the list, and send the full list back.
- Omit \`ingredients\` to leave them unchanged. Send \`[]\` to remove all ingredients.
- Edits cascade to daily meal plans automatically: plans reference recipes by id, so new
  ingredients, amounts, and the new recipe name show up in plans and the shopping list.
- Daily meal plan names are **not** changed when you rename a recipe or change its \`type\`.
  Plan names are kept as they are; they are only generated when recipes are assigned to or
  removed from a plan's meals.

\`\`\`bash
curl -X PATCH "${api}/recipes/3d5e..." \\
  -H "Authorization: Bearer $PAZ_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{ "type": "side", "suitable_for_vegan": true }'
\`\`\`

### DELETE /recipes/{id}

Permanently deletes the recipe. It is removed from every daily meal plan and meal calendar
day that used it (the plans and days themselves stay). The names of affected daily meal
plans are regenerated from their remaining main dishes. Always confirm with the user first.

\`\`\`json
{ "deleted": true, "id": "uuid", "affected_meal_plan_ids": ["uuid"] }
\`\`\`

### GET /ingredients

Lists ingredients ordered by name (max 1000).

| Query | Description |
| --- | --- |
| \`q\` | Partial, case-insensitive name search |
| \`type\` | Filter by ingredient type |

\`\`\`json
{
  "count": 1,
  "ingredients": [
    { "id": "a1...", "name": "Arroz", "type": "staple", "measurement": "g", "add_to_shopping_list_per_person": null, "add_to_shopping_list_per_week": null }
  ]
}
\`\`\`

### POST /ingredients

Creates an ingredient. Returns \`201\` with \`{ "ingredient": { ... } }\`.
If one with the same name already exists you get \`409 CONFLICT\` with the existing ingredient in
\`error.details.ingredient\` — use it instead.

| Field | Required | Notes |
| --- | --- | --- |
| \`name\` | yes | Spanish name, singular, capitalized (e.g. \`Tomate\`) |
| \`measurement\` | yes | Default unit: use \`g\` for solids bought by weight, \`ml\` for liquids, \`unit\` for countable items |
| \`type\` | no | Default \`other\` |
| \`add_to_shopping_list_per_person\`, \`add_to_shopping_list_per_week\` | no | numbers ≥ 0 |

\`\`\`bash
curl -X POST "${api}/ingredients" \\
  -H "Authorization: Bearer $PAZ_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{ "name": "Garbanzos", "type": "staple", "measurement": "g" }'
\`\`\`

## Errors

\`\`\`json
{ "error": { "code": "UNKNOWN_INGREDIENT", "message": "Some ingredients do not exist...", "details": { "unknown": ["Quinua roja"] } } }
\`\`\`

| HTTP | code | Meaning / what to do |
| --- | --- | --- |
| 400 | \`INVALID_INPUT\` | Bad body or query. \`details.fieldErrors\` says which field. |
| 401 | \`UNAUTHORIZED\` | Missing or wrong API key |
| 404 | \`NOT_FOUND\` | Recipe id does not exist |
| 409 | \`CONFLICT\` | Name already used. \`details.id\` (recipe) or \`details.ingredient\` points to the existing one. |
| 422 | \`UNKNOWN_INGREDIENT\` | \`details.unknown\` lists ingredient names/ids that were not found |
| 503 | \`NOT_CONFIGURED\` | The API key is not configured on the server |
| 500 | \`INTERNAL_ERROR\` | Unexpected error; retry once, then report it |

## Guidelines for the assistant

- Always confirm with the user before creating ingredients or changing an existing recipe.
- Never invent ingredient ids; use names from \`GET /ingredients\` or ids returned by the API.
- Keep amounts realistic per person (a main protein is usually 100–200 g; spices 1–10 g).
- Changes are visible immediately in the Paz app under **Recipes**, and flow into the shopping list.
`
}
