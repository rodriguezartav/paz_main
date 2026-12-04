import type { NextRequest } from 'next/server'
import { buildFullDocs, markdownResponse } from '@/lib/api/docs-index'
import { getBaseUrl } from '@/lib/api/v1'

export const dynamic = 'force-dynamic'

export function GET(request: NextRequest) {
  return markdownResponse(buildFullDocs(getBaseUrl(request)))
}
