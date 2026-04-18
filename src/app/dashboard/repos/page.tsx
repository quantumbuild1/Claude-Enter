'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

interface Account { id: string; github_login: string }
interface Repo {
  id: string; owner: string; name: string; full_name: string
  private: boolean; language: string | null; last_synced_at: string | null
  metadata: { stars?: number; forks?: number } | null
}

export default function ReposPage() {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [activeAccountId, setActiveAccountId] = useState<string>('')
  const [repos, setRepos] = useState<Repo[]>([])
  const [loading, setLoading] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch('/api/accounts')
      .then((r) => r.json())
      .then(({ accounts }) => {
        setAccounts(accounts ?? [])
        if (accounts?.length) setActiveAccountId(accounts[0].id)
      })
  }, [])

  useEffect(() => {
    if (!activeAccountId) return
    setLoading(true)
    fetch(`/api/repos?accountId=${activeAccountId}`)
      .then((r) => r.json())
      .then(({ repos }) => setRepos(repos ?? []))
      .catch(() => setError('Failed to load repos'))
      .finally(() => setLoading(false))
  }, [activeAccountId])

  async function syncRepos() {
    if (!activeAccountId) return
    setSyncing(true)
    await fetch(`/api/repos?accountId=${activeAccountId}`)
      .then((r) => r.json())
      .then(({ repos }) => setRepos(repos ?? []))
    setSyncing(false)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Repositories</h1>
          <p className="text-sm text-muted-foreground mt-1">{repos.length} repos cached</p>
        </div>
        <div className="flex items-center gap-3">
          {accounts.length > 1 && (
            <select
              value={activeAccountId}
              onChange={(e) => setActiveAccountId(e.target.value)}
              className="rounded-md border border-input bg-background px-3 py-1.5 text-sm"
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.github_login}</option>
              ))}
            </select>
          )}
          <button
            onClick={syncRepos}
            disabled={syncing || !activeAccountId}
            className="inline-flex items-center rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-accent disabled:opacity-50"
          >
            {syncing ? 'Syncing…' : 'Sync Repos'}
          </button>
        </div>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="rounded-lg border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="px-4 py-3 text-left font-medium">Repository</th>
              <th className="px-4 py-3 text-left font-medium">Language</th>
              <th className="px-4 py-3 text-left font-medium">Stars</th>
              <th className="px-4 py-3 text-left font-medium">Visibility</th>
              <th className="px-4 py-3 text-left font-medium">Last synced</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {loading
              ? Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 5 }).map((_, j) => (
                      <td key={j} className="px-4 py-3">
                        <div className="h-4 rounded bg-muted animate-pulse" />
                      </td>
                    ))}
                  </tr>
                ))
              : repos.map((repo) => (
                  <tr key={repo.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <Link
                        href={`/dashboard/repos/${repo.id}`}
                        className="font-medium text-primary hover:underline"
                      >
                        {repo.full_name}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{repo.language ?? '—'}</td>
                    <td className="px-4 py-3 text-muted-foreground">{repo.metadata?.stars ?? 0}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                        repo.private
                          ? 'bg-yellow-100 text-yellow-800'
                          : 'bg-green-100 text-green-800'
                      }`}>
                        {repo.private ? 'Private' : 'Public'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">
                      {repo.last_synced_at ? new Date(repo.last_synced_at).toLocaleString() : '—'}
                    </td>
                  </tr>
                ))}
          </tbody>
        </table>

        {!loading && repos.length === 0 && (
          <div className="px-4 py-10 text-center text-sm text-muted-foreground">
            No repos found. Connect a GitHub account and click &quot;Sync Repos&quot;.
          </div>
        )}
      </div>
    </div>
  )
}
