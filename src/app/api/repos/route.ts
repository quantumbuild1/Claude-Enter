import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'
import { getOctokitForAccount, fetchUserRepos } from '@/lib/github/client'
import { auditLog } from '@/lib/audit'
import { checkLimit, PlanLimitError } from '@/lib/plan-limits'

export async function GET(req: NextRequest) {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const accountId = req.nextUrl.searchParams.get('accountId')
  if (!accountId) return NextResponse.json({ error: 'accountId required' }, { status: 400 })

  try {
    await checkLimit(user.id, 'repos', async (uid) => {
      const { count } = await supabase
        .from('repositories')
        .select('id', { count: 'exact', head: true })
        .eq('account_id', accountId)
      return count ?? 0
    })
  } catch (err) {
    if (err instanceof PlanLimitError) {
      return NextResponse.json({ error: err.message, upgrade: true }, { status: 403 })
    }
    throw err
  }

  const octokit = await getOctokitForAccount(accountId)
  const repos = await fetchUserRepos(octokit)

  // Upsert into cache
  await supabase.from('repositories').upsert(
    repos.map((r) => ({
      account_id: accountId,
      github_repo_id: r.id,
      owner: r.owner.login,
      name: r.name,
      full_name: r.full_name,
      private: r.private,
      default_branch: r.default_branch,
      language: r.language,
      last_synced_at: new Date().toISOString(),
      metadata: { stars: r.stargazers_count, forks: r.forks_count, topics: r.topics },
    })),
    { onConflict: 'account_id,github_repo_id', ignoreDuplicates: false }
  )

  await auditLog({ userId: user.id, accountId, action: 'repo.list' })

  return NextResponse.json({ repos })
}
