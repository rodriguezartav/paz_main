import type { NextRequest } from 'next/server'
import { DOC_SECTIONS } from '@/lib/api/docs-index'
import { apiJson, apiOptions, getBaseUrl } from '@/lib/api/v1'

export const dynamic = 'force-dynamic'

export function OPTIONS() {
  return apiOptions()
}

export function GET(request: NextRequest) {
  const base = getBaseUrl(request)
  return apiJson({
    name: 'Paz Reservations API',
    version: 'v1',
    llms_txt: `${base}/llms.txt`,
    full_docs: `${base}/llms-full.txt`,
    docs: Object.fromEntries(DOC_SECTIONS.map((s) => [s.key, `${base}${s.path}`])),
    endpoints: [
      { method: 'GET', path: '/recipes', auth: true },
      { method: 'GET', path: '/recipes/{id}', auth: true },
      { method: 'POST', path: '/recipes', auth: true },
      { method: 'PATCH', path: '/recipes/{id}', auth: true },
      { method: 'DELETE', path: '/recipes/{id}', auth: true },
      { method: 'GET', path: '/ingredients', auth: true },
      { method: 'POST', path: '/ingredients', auth: true },
      { method: 'GET', path: '/meal-plans', auth: true },
      { method: 'GET', path: '/meal-plans/{id}', auth: true },
      { method: 'POST', path: '/meal-plans', auth: true },
      { method: 'PATCH', path: '/meal-plans/{id}', auth: true },
      { method: 'DELETE', path: '/meal-plans/{id}', auth: true },
      { method: 'GET', path: '/meal-calendar', auth: true },
      { method: 'GET', path: '/meal-calendar/{date}', auth: true },
      { method: 'PUT', path: '/meal-calendar/{date}', auth: true },
      { method: 'PATCH', path: '/meal-calendar/{date}', auth: true },
      { method: 'DELETE', path: '/meal-calendar/{date}', auth: true },
      { method: 'GET', path: '/shopping-list', auth: true },
      { method: 'GET', path: '/rooms', auth: false },
      { method: 'GET', path: '/rates', auth: false },
      { method: 'GET', path: '/rates/quote', auth: false },
      { method: 'GET', path: '/reservations', auth: true },
      { method: 'GET', path: '/reservations/{id}', auth: true },
      { method: 'POST', path: '/reservations', auth: true },
      { method: 'GET', path: '/plans', auth: false },
      { method: 'GET', path: '/room-reservations/quote', auth: false },
      { method: 'GET', path: '/room-reservations', auth: true },
      { method: 'GET', path: '/room-reservations/{id}', auth: true },
      { method: 'POST', path: '/room-reservations', auth: true },
      { method: 'POST', path: '/room-reservations/{id}/items', auth: true },
    ],
  })
}
