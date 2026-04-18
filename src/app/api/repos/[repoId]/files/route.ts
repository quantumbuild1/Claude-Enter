import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'
import { getOctokitForAccount, fetchFileContents } from '@/lib/github/client'
import { auditLog } from '@/lib/audit'

export async function GET(
  req: NextRequest,
  { params }: { params: { repoId: string } }
) {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const path = req.nextUrl.searchParams.get('path') ?? ''
  const ref = req.nextUrl.searchParams.get('ref') ?? undefined

  const { data: repo } = await supabase
    .from('repositories')
    .select('owner, name, account_id')
    .eq('id', params.repoId)
    .single()

  if (!repo) return NextResponse.json({ error: 'Repo not found' }, { status: 404 })

  const octokit = await getOctokitForAccount(repo.account_id)
  const contents = await fetchFileContents(octokit, repo.owner, repo.name, path, ref)

  await auditLog({
    userId: user.id,
    accountId: repo.account_id,
    action: 'file.read',
    resource: `${repo.owner}/${repo.name}/${path}`,
  })

  return NextResponse.json({ contents })
}
