import { notFound } from 'next/navigation'
import { getRecipes } from '@/lib/db/queries'
import { getDailyMenuTemplateById } from '@/lib/db/daily-meals'
import { TemplateEditorClient } from './template-editor-client'

export const metadata = {
  title: 'Edit Daily Plan - Meal Planner',
  description: 'Edit the brunch and dinner of a daily meal plan',
}

interface PageProps {
  params: Promise<{ id: string }>
}

export default async function TemplateEditorPage({ params }: PageProps) {
  const { id } = await params
  const [template, recipes] = await Promise.all([getDailyMenuTemplateById(id), getRecipes()])
  if (!template) notFound()
  return <TemplateEditorClient template={template} recipes={recipes} />
}
