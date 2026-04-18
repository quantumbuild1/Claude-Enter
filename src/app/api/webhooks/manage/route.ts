import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase/server'
import { getOctokitForAccount, registerWebhook, deleteWebhook } from '@/lib/github/client'
import { auditLog } from '@/lib/audit'
import { randomBytes } from 'crypto'

export async function GET() {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: accounts } = await supabase
    .from('github_accounts')
    .select('id')
    .eq('user_id', user.id)

  const accountIds = (accounts ?? []).map((a) => a.id)

  const { data: repos } = await supabase
    .from('repositories')
    .select('id, full_name, webhook_hook_id, account_id')
    .in('account_id', accountIds.length ? accountIds : ['_none_'])
    .order('full_name')

  return NextResponse.json({ repos: repos ?? [] })
}

export async function POST(req: NextRequest) {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { repoId } = await req.json().catch(() => ({}))
  if (!repoId) return NextResponse.json({ error: 'repoId required' }, { status: 400 })

  const { data: repo } = await supabase
    .from('repositories')
    .select('owner, name, account_id, metadata')
    .eq('id', repoId)
    .single()

  if (!repo) return NextResponse.json({ error: 'Repo not found' }, { status: 404 })

  const secret = randomBytes(32).toString('hex')
  const webhookUrl = `${process.env.NEXT_PUBLIC_APP_URL}/api/webhooks/github`

  const octokit = await getOctokitForAccount(repo.account_id)
  const hook = await registerWebhook(octokit, repo.owner, repo.name, webhookUrl, secret)

  await supabase
    .from('repositories')
    .update({
      webhook_hook_id: hook.id,
      metadata: { ...(repo.metadata as object ?? {}), webhook_secret: secret },
    })
    .eq('id', repoId)

  await auditLog({ userId: user.id, accountId: repo.account_id, action: 'webhook.create', resource: `${repo.owner}/${repo.name}` })

  return NextResponse.json({ enabled: true, hook_id: hook.id })
}

export async function DELETE(req: NextRequest) {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { repoId } = await req.json().catch(() => ({}))
  if (!repoId) return NextResponse.json({ error: 'repoId required' }, { status: 400 })

  const { data: repo } = await supabase
    .from('repositories')
    .select('owner, name, account_id, webhook_hook_id')
    .eq('id', repoId)
    .single()

  if (!repo || !repo.webhook_hook_id) return NextResponse.json({ error: 'No active webhook' }, { status: 400 })

  const octokit = await getOctokitForAccount(repo.account_id)
  await deleteWebhook(octokit, repo.owner, repo.name, repo.webhook_hook_id)

  await supabase
    .from('repositories')
    .update({ webhook_hook_id: null })
    .eq('id', repoId)

  await auditLog({ userId: user.id, action: 'webhook.delete', resource: `${repo.owner}/${repo.name}` })

  return NextResponse.json({ disabled: true })
}
