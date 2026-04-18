import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'
import { getOctokitForAccount, searchCode } from '@/lib/github/client'
import { auditLog } from '@/lib/audit'

export async function GET(req: NextRequest) {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const q = req.nextUrl.searchParams.get('q')
  const accountId = req.nextUrl.searchParams.get('accountId')

  if (!q || q.trim().length < 2) {
    return NextResponse.json({ error: 'Query too short' }, { status: 400 })
  }

  if (!accountId) {
    return NextResponse.json({ error: 'accountId required' }, { status: 400 })
  }

  const octokit = await getOctokitForAccount(accountId)
  const results = await searchCode(octokit, q)

  await auditLog({
    userId: user.id,
    accountId,
    action: 'file.search',
    resource: q,
    metadata: { total_count: results.total_count },
  })

  return NextResponse.json({ results: results.items, total: results.total_count })
}
