import type { NextRequest } from 'next/server'
import { buildBookingDocs } from '@/lib/api/booking-docs'
import { getBaseUrl } from '@/lib/api/v1'

export const dynamic = 'force-dynamic'

export function GET(request: NextRequest) {
  return new Response(buildBookingDocs(getBaseUrl(request)), {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
    },
  })
}
