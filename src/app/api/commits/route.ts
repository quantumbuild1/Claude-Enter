import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'
import { auditLog } from '@/lib/audit'

export async function GET(req: NextRequest) {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const repoId = req.nextUrl.searchParams.get('repoId')
  const limit = Math.min(Number(req.nextUrl.searchParams.get('limit') ?? '50'), 100)

  // Get all account IDs for this user
  const { data: accounts } = await supabase
    .from('github_accounts')
    .select('id')
    .eq('user_id', user.id)

  const accountIds = (accounts ?? []).map((a) => a.id)
  if (accountIds.length === 0) return NextResponse.json({ commits: [] })

  // Get repos belonging to those accounts
  let repoQuery = supabase
    .from('repositories')
    .select('id')
    .in('account_id', accountIds)

  if (repoId) repoQuery = repoQuery.eq('id', repoId)

  const { data: repos } = await repoQuery
  const repoIds = (repos ?? []).map((r) => r.id)
  if (repoIds.length === 0) return NextResponse.json({ commits: [] })

  const { data: commits, error } = await supabase
    .from('commits')
    .select('id, sha, author, message, committed_at, url, repo_id, repositories(owner, name)')
    .in('repo_id', repoIds)
    .order('committed_at', { ascending: false })
    .limit(limit)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await auditLog({ userId: user.id, action: 'commit.view' })

  return NextResponse.json({ commits: commits ?? [] })
}
