import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'
import { checkLimit, PlanLimitError } from '@/lib/plan-limits'
import { auditLog } from '@/lib/audit'
import { z } from 'zod'

const CreateSchema = z.object({
  trigger: z.enum(['push', 'pull_request', 'release', 'schedule']),
  action: z.enum(['email', 'slack', 'webhook', 'backup']),
  config: z.record(z.string()).default({}),
  repo_id: z.string().uuid().optional(),
  active: z.boolean().default(true),
})

export async function GET() {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data, error } = await supabase
    .from('automation_rules')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({ rules: data ?? [] })
}

export async function POST(req: NextRequest) {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    await checkLimit(user.id, 'automations', async (uid) => {
      const { count } = await supabase
        .from('automation_rules')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', uid)
      return count ?? 0
    })
  } catch (err) {
    if (err instanceof PlanLimitError) {
      return NextResponse.json({ error: err.message, upgrade: true }, { status: 403 })
    }
    throw err
  }

  const body = await req.json().catch(() => null)
  const parsed = CreateSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
  }

  const { data, error } = await supabase
    .from('automation_rules')
    .insert({ user_id: user.id, ...parsed.data })
    .select()
    .single()

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await auditLog({ userId: user.id, action: 'automation.create', resource: `${data.trigger}→${data.action}` })

  return NextResponse.json({ rule: data }, { status: 201 })
}
