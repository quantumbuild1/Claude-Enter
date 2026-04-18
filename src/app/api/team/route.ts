import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'
import { createClient } from '@supabase/supabase-js'
import { assertCan } from '@/lib/rbac'
import { checkLimit, PlanLimitError } from '@/lib/plan-limits'
import { auditLog } from '@/lib/audit'

const serviceSupabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export async function GET() {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: members } = await serviceSupabase
    .from('team_members')
    .select('id, member_id, role, created_at, users!team_members_member_id_fkey(email)')
    .eq('owner_id', user.id)
    .order('created_at')

  return NextResponse.json({ members: members ?? [] })
}

export async function POST(req: NextRequest) {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // Only owners can invite (the workspace owner is always 'owner' role)
  try { assertCan('owner', 'members.invite') } catch {
    return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 })
  }

  try {
    await checkLimit(user.id, 'team_seats', async (uid) => {
      const { count } = await serviceSupabase
        .from('team_members')
        .select('id', { count: 'exact', head: true })
        .eq('owner_id', uid)
      return count ?? 0
    })
  } catch (err) {
    if (err instanceof PlanLimitError) {
      return NextResponse.json({ error: err.message, upgrade: true }, { status: 403 })
    }
    throw err
  }

  const { email, role = 'viewer' } = await req.json().catch(() => ({}))
  if (!email) return NextResponse.json({ error: 'email required' }, { status: 400 })
  if (!['admin', 'viewer'].includes(role)) {
    return NextResponse.json({ error: 'Invalid role' }, { status: 400 })
  }

  // Look up target user by email
  const { data: target } = await serviceSupabase
    .from('users')
    .select('id')
    .eq('email', email)
    .single()

  if (!target) {
    return NextResponse.json({ error: 'User not found. They must sign up first.' }, { status: 404 })
  }

  if (target.id === user.id) {
    return NextResponse.json({ error: 'Cannot invite yourself' }, { status: 400 })
  }

  const { error } = await serviceSupabase
    .from('team_members')
    .insert({ owner_id: user.id, member_id: target.id, role })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await auditLog({ userId: user.id, action: 'member.invite', resource: email })

  return NextResponse.json({ invited: true }, { status: 201 })
}
