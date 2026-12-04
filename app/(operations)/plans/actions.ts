'use server'

import { z } from 'zod'
import { revalidatePath } from 'next/cache'
import { getSession } from '@/lib/auth/utils'
import { createClient } from '@/lib/supabase/server'

type Result = { ok: true } | { ok: false; error: string }

const planSchema = z.object({
  category: z.enum(['meal_plan', 'activity_plan']),
  name: z.string().trim().min(1, 'Name is required').max(120),
  english_name: z.string().trim().max(120).nullable(),
  description: z.string().trim().max(500).nullable(),
  default_price: z.number().min(0, 'Price cannot be negative').max(100_000),
  price_unit: z.enum(['per_night', 'per_stay']),
  is_active: z.boolean(),
})

export type PlanInput = z.infer<typeof planSchema>

function revalidate() {
  revalidatePath('/plans')
  revalidatePath('/reservations')
}

function slugify(name: string) {
  return (
    name
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 40) || 'plan'
  )
}

export async function createPlanAction(input: PlanInput): Promise<Result> {
  if (!(await getSession())) return { ok: false, error: 'You must be signed in.' }
  const parsed = planSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }

  const supabase = await createClient()
  const { count } = await supabase
    .from('reservation_products')
    .select('id', { count: 'exact', head: true })
    .eq('category', parsed.data.category)

  const { error } = await supabase.from('reservation_products').insert({
    ...parsed.data,
    code: `${slugify(parsed.data.name)}_${crypto.randomUUID().slice(0, 6)}`,
    sort_order: (count ?? 0) + 1,
  })
  if (error) return { ok: false, error: error.message }

  revalidate()
  return { ok: true }
}

export async function updatePlanAction(id: string, input: PlanInput): Promise<Result> {
  if (!(await getSession())) return { ok: false, error: 'You must be signed in.' }
  if (!z.string().uuid().safeParse(id).success) return { ok: false, error: 'Invalid plan' }
  const parsed = planSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid input' }

  const supabase = await createClient()
  const { error } = await supabase
    .from('reservation_products')
    .update({ ...parsed.data, updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) return { ok: false, error: error.message }

  revalidate()
  return { ok: true }
}

export async function deletePlanAction(id: string): Promise<Result> {
  if (!(await getSession())) return { ok: false, error: 'You must be signed in.' }
  if (!z.string().uuid().safeParse(id).success) return { ok: false, error: 'Invalid plan' }

  const supabase = await createClient()
  const { error } = await supabase.from('reservation_products').delete().eq('id', id)
  if (error) return { ok: false, error: error.message }

  revalidate()
  return { ok: true }
}
