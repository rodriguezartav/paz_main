import { buildApiDocs } from './docs'
import { buildBookingDocs } from './booking-docs'
import { buildMealsApiDocs } from './meals-docs'
import { buildMenuApiDocs } from './menu-docs'
import { buildRecipesApiDocs } from './recipes-docs'

type DocSection = {
  key: string
  title: string
  path: string
  summary: string
  build: (baseUrl: string) => string
}

export const DOC_SECTIONS: DocSection[] = [
  {
    key: 'booking',
    title: 'Website booking guide',
    path: '/api/v1/booking/docs',
    summary:
      'Step-by-step booking flow for the public website: load meal and activity plans, find rooms, quote, book, errors, Next.js example.',
    build: buildBookingDocs,
  },
  {
    key: 'reservations',
    title: 'Reservations, rooms and rates',
    path: '/api/v1/docs',
    summary:
      'Authentication, rooms, availability, rates, quotes, reservations, room reservations with room/meal plan price overrides, errors.',
    build: buildApiDocs,
  },
  {
    key: 'recipes',
    title: 'Recipes and ingredients',
    path: '/api/v1/recipes/docs',
    summary: 'Create, read, update and delete recipes and their ingredients.',
    build: buildRecipesApiDocs,
  },
  {
    key: 'meals',
    title: 'Meal plans, meal calendar and shopping list',
    path: '/api/v1/meals/docs',
    summary: 'Daily meal plans, assigning plans to calendar dates, and the generated shopping list.',
    build: buildMealsApiDocs,
  },
  {
    key: 'menu',
    title: 'Weekly menu',
    path: '/api/v1/menu/docs',
    summary: 'Read the served menu for a date range with guest counts per meal.',
    build: buildMenuApiDocs,
  },
]

export function buildLlmsTxt(baseUrl: string): string {
  const sections = DOC_SECTIONS.map(
    (s) => `- [${s.title}](${baseUrl}${s.path}): ${s.summary}`,
  ).join('\n')

  return `# Paz API

> HTTP JSON API for Paz: rooms, rates, reservations, recipes, meal plans and the weekly menu.
> Base URL: ${baseUrl}/api/v1. Authenticated endpoints need the header \`x-api-key\`.

All documentation is markdown and can be fetched without an API key.

## Docs

${sections}

## Machine-readable

- [Full documentation in one file](${baseUrl}/llms-full.txt): every section below concatenated
- [Endpoint index (JSON)](${baseUrl}/api/v1): every method, path and whether it needs a key
- [Human-readable page](${baseUrl}/developers)
`
}

export function buildFullDocs(baseUrl: string): string {
  const toc = DOC_SECTIONS.map((s, i) => `${i + 1}. ${s.title} — ${baseUrl}${s.path}`).join('\n')
  const body = DOC_SECTIONS.map((s) => s.build(baseUrl).trim()).join('\n\n---\n\n')

  return `# Paz API — complete documentation

This file contains every Paz API document in one place. Sections:

${toc}

---

${body}
`
}

export function markdownResponse(text: string): Response {
  return new Response(text, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
    },
  })
}
