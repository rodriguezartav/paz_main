import type { NextRequest } from 'next/server'
import { buildMealsApiDocs } from '@/lib/api/meals-docs'
import { getBaseUrl } from '@/lib/api/v1'

export const dynamic = 'force-dynamic'

export function GET(request: NextRequest) {
  return new Response(buildMealsApiDocs(getBaseUrl(request)), {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
    },
  })
}
