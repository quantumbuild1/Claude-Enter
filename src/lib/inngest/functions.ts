import { inngest } from './client'
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

// New commit → Slack/email alert
export const commitAlertFunction = inngest.createFunction(
  { id: 'commit-alert', retries: 3 },
  { event: 'github/push' },
  async ({ event, step }) => {
    const repoFullName: string = event.data.repository?.full_name
    const pusher: string = event.data.pusher?.name
    const commits: Array<{ id: string; message: string; url: string }> = event.data.commits ?? []

    if (!repoFullName || commits.length === 0) return { skipped: true }

    const { data: rules } = await step.run('fetch-rules', () =>
      supabase
        .from('automation_rules')
        .select('*')
        .eq('active', true)
        .in('trigger', ['push'])
    )

    if (!rules || rules.length === 0) return { skipped: true }

    for (const rule of rules) {
      if (rule.action === 'slack') {
        await step.run(`slack-${rule.id}`, () =>
          fetch(rule.config.slack_webhook_url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: `*New push* to \`${repoFullName}\` by *${pusher}*\n${commits.length} commit(s): ${commits[0].message}`,
            }),
          })
        )
      }

      if (rule.action === 'email') {
        await step.run(`email-${rule.id}`, async () => {
          const { Resend } = await import('resend')
          const resend = new Resend(process.env.RESEND_API_KEY)
          await resend.emails.send({
            from: 'alerts@yourdomain.com',
            to: rule.config.email,
            subject: `[GCL] New push to ${repoFullName}`,
            text: `${pusher} pushed ${commits.length} commit(s) to ${repoFullName}.\n\n${commits.map((c) => `- ${c.message}`).join('\n')}`,
          })
        })
      }
    }

    return { processed: rules.length }
  }
)

// New push → backup repo tarball to Supabase Storage
export const repoBackupFunction = inngest.createFunction(
  { id: 'repo-backup', retries: 2 },
  { event: 'github/push' },
  async ({ event, step }) => {
    const repoFullName: string = event.data.repository?.full_name
    const repoId: string | undefined = event.data.repository?.gcl_repo_id

    if (!repoId) return { skipped: true, reason: 'no gcl_repo_id in payload' }

    const { data: rules } = await step.run('check-backup-rule', () =>
      supabase
        .from('automation_rules')
        .select('id')
        .eq('repo_id', repoId)
        .eq('trigger', 'push')
        .eq('action', 'backup')
        .eq('active', true)
        .limit(1)
    )

    if (!rules || rules.length === 0) return { skipped: true }

    const { data: account } = await step.run('fetch-account', () =>
      supabase
        .from('repositories')
        .select('account_id')
        .eq('id', repoId)
        .single()
    )

    if (!account) return { skipped: true }

    await step.run('download-and-store', async () => {
      const { decryptToken } = await import('@/lib/encryption')
      const { data: tokenRow } = await supabase
        .from('github_accounts')
        .select('token_encrypted, token_iv')
        .eq('id', account.account_id)
        .single()

      if (!tokenRow) throw new Error('Token not found')

      const token = decryptToken(tokenRow.token_encrypted, tokenRow.token_iv)
      const tarballRes = await fetch(
        `https://api.github.com/repos/${repoFullName}/tarball`,
        { headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' } }
      )

      if (!tarballRes.ok) throw new Error(`Tarball fetch failed: ${tarballRes.status}`)

      const buffer = await tarballRes.arrayBuffer()
      const filename = `${repoId}/${Date.now()}.tar.gz`

      const { error } = await supabase.storage
        .from('repo-backups')
        .upload(filename, buffer, { contentType: 'application/gzip' })

      if (error) throw error
      return { filename }
    })

    return { backed_up: repoFullName }
  }
)

// Polling fallback: runs every 15 min for repos without webhooks
export const pollCommitsFunction = inngest.createFunction(
  { id: 'poll-commits' },
  { cron: '*/15 * * * *' },
  async ({ step }) => {
    const { data: repos } = await step.run('fetch-repos-without-webhooks', () =>
      supabase
        .from('repositories')
        .select('id, full_name, account_id, last_synced_at')
        .is('webhook_hook_id', null)
        .limit(50)
    )

    if (!repos || repos.length === 0) return { polled: 0 }

    let synced = 0
    for (const repo of repos) {
      await step.run(`sync-${repo.id}`, async () => {
        const { getOctokitForAccount, fetchCommits } = await import('@/lib/github/client')
        const octokit = await getOctokitForAccount(repo.account_id)
        const [owner, name] = repo.full_name.split('/')
        const commits = await fetchCommits(octokit, owner, name, {
          per_page: 20,
          since: repo.last_synced_at ?? undefined,
        })

        if (commits.length > 0) {
          await supabase.from('commits').upsert(
            commits.map((c) => ({
              repo_id: repo.id,
              sha: c.sha,
              author: c.commit.author?.name,
              message: c.commit.message,
              committed_at: c.commit.author?.date,
              url: c.html_url,
            })),
            { onConflict: 'repo_id,sha', ignoreDuplicates: true }
          )
        }

        await supabase
          .from('repositories')
          .update({ last_synced_at: new Date().toISOString() })
          .eq('id', repo.id)

        synced++
      })
    }

    return { polled: repos.length, synced }
  }
)

export const functions = [commitAlertFunction, repoBackupFunction, pollCommitsFunction]
