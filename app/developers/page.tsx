import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { DOC_SECTIONS, buildFullDocs } from '@/lib/api/docs-index'
import { CopyDocsButton } from './copy-docs-button'

export const metadata: Metadata = {
  title: 'Paz Reservations API — Developer Docs',
  description: 'How to list rooms, check availability, get rates and create reservations at Paz via API.',
}

export default async function DevelopersPage() {
  const h = await headers()
  const proto = h.get('x-forwarded-proto') || 'https'
  const host = h.get('x-forwarded-host') || h.get('host') || 'localhost:3000'
  const baseUrl = `${proto}://${host}`
  const docs = buildFullDocs(baseUrl)
  const docsUrl = `${baseUrl}/llms.txt`

  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col gap-8 px-4 py-12">
      <header className="flex flex-col gap-4">
        <p className="font-mono text-sm text-muted-foreground">API v1</p>
        <h1 className="text-balance text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
          Paz Reservations API
        </h1>
        <p className="text-pretty leading-relaxed text-muted-foreground">
          Query rooms, availability and rates, and create reservations from another app. To build an
          integration with v0, paste this into the other project&apos;s chat:
        </p>
        <div className="flex flex-col gap-3 rounded-lg border border-border bg-muted p-4">
          <code className="break-all font-mono text-sm text-foreground">
            {`Read ${docsUrl} and integrate the Paz API.`}
          </code>
          <div className="flex flex-wrap gap-3">
            <CopyDocsButton text={docs} />
            <a
              href="/llms-full.txt"
              className="inline-flex items-center rounded-md border border-border px-3 py-2 text-sm text-foreground hover:bg-background"
            >
              Open full markdown
            </a>
          </div>
        </div>
      </header>

      <nav aria-label="API documents" className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-foreground">All documents</h2>
        <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
          {[
            { title: 'Index for AI agents (llms.txt)', path: '/llms.txt', summary: 'Links to every document below.' },
            { title: 'Endpoint index (JSON)', path: '/api/v1', summary: 'Every method and path, and whether it needs a key.' },
            ...DOC_SECTIONS,
          ].map((s) => (
            <li key={s.path} className="flex flex-col gap-1 p-4">
              <a href={s.path} className="font-medium text-foreground underline-offset-4 hover:underline">
                {s.title}
              </a>
              <code className="break-all font-mono text-xs text-muted-foreground">{s.path}</code>
              <p className="text-sm leading-relaxed text-muted-foreground">{s.summary}</p>
            </li>
          ))}
        </ul>
      </nav>

      <section aria-label="Full API documentation">
        <pre className="overflow-x-auto whitespace-pre-wrap rounded-lg border border-border bg-card p-6 font-mono text-sm leading-relaxed text-card-foreground">
          {docs}
        </pre>
      </section>
    </main>
  )
}
