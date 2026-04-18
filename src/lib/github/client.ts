import { Octokit } from 'octokit'
import { decryptToken } from '@/lib/encryption'
import { createServerClient } from '@/lib/supabase/server'

export async function getOctokitForAccount(accountId: string): Promise<Octokit> {
  const supabase = createServerClient()

  const { data, error } = await supabase
    .from('github_accounts')
    .select('token_encrypted, token_iv')
    .eq('id', accountId)
    .single()

  if (error || !data) throw new Error(`Account not found: ${accountId}`)

  const token = decryptToken(data.token_encrypted, data.token_iv)

  return new Octokit({ auth: token })
}

export async function fetchUserRepos(octokit: Octokit, page = 1) {
  const { data } = await octokit.rest.repos.listForAuthenticatedUser({
    per_page: 100,
    page,
    sort: 'updated',
  })
  return data
}

export async function fetchOrgRepos(octokit: Octokit, org: string, page = 1) {
  const { data } = await octokit.rest.repos.listForOrg({
    org,
    per_page: 100,
    page,
    sort: 'updated',
  })
  return data
}

export async function fetchFileContents(
  octokit: Octokit,
  owner: string,
  repo: string,
  path: string,
  ref?: string
) {
  const { data } = await octokit.rest.repos.getContent({ owner, repo, path, ref })
  return data
}

export async function fetchCommits(
  octokit: Octokit,
  owner: string,
  repo: string,
  options: { per_page?: number; since?: string } = {}
) {
  const { data } = await octokit.rest.repos.listCommits({
    owner,
    repo,
    per_page: options.per_page ?? 30,
    since: options.since,
  })
  return data
}

export async function searchCode(octokit: Octokit, query: string, page = 1) {
  const { data } = await octokit.rest.search.code({
    q: query,
    per_page: 30,
    page,
  })
  return data
}

export async function registerWebhook(
  octokit: Octokit,
  owner: string,
  repo: string,
  webhookUrl: string,
  secret: string
) {
  const { data } = await octokit.rest.repos.createWebhook({
    owner,
    repo,
    name: 'web',
    active: true,
    events: ['push', 'pull_request', 'release', 'create', 'delete'],
    config: { url: webhookUrl, content_type: 'json', secret },
  })
  return data
}

export async function deleteWebhook(
  octokit: Octokit,
  owner: string,
  repo: string,
  hookId: number
) {
  await octokit.rest.repos.deleteWebhook({ owner, repo, hook_id: hookId })
}
