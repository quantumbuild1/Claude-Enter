'use client'

import { useEffect, useState } from 'react'

interface Repo {
  id: string; full_name: string; webhook_hook_id: number | null; account_id: string
}

export default function WebhooksPage() {
  const [repos, setRepos] = useState<Repo[]>([])
  const [loading, setLoading] = useState(true)
  const [toggling, setToggling] = useState<string | null>(null)

  async function loadRepos() {
    const res = await fetch('/api/webhooks/manage')
    const { repos } = await res.json()
    setRepos(repos ?? [])
  }

  useEffect(() => {
    loadRepos().finally(() => setLoading(false))
  }, [])

  async function toggle(repo: Repo) {
    setToggling(repo.id)
    if (repo.webhook_hook_id) {
      await fetch('/api/webhooks/manage', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repoId: repo.id }),
      })
    } else {
      await fetch('/api/webhooks/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ repoId: repo.id }),
      })
    }
    await loadRepos()
    setToggling(null)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Webhooks</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Enable webhooks to receive live push events and trigger automations instantly
        </p>
      </div>

      <div className="rounded-lg border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="px-4 py-3 text-left font-medium">Repository</th>
              <th className="px-4 py-3 text-left font-medium">Status</th>
              <th className="px-4 py-3 text-left font-medium">Enable</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {loading
              ? Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td className="px-4 py-3"><div className="h-4 w-48 rounded bg-muted animate-pulse" /></td>
                    <td className="px-4 py-3"><div className="h-4 w-16 rounded bg-muted animate-pulse" /></td>
                    <td className="px-4 py-3"><div className="h-5 w-9 rounded-full bg-muted animate-pulse" /></td>
                  </tr>
                ))
              : repos.map((repo) => {
                  const active = !!repo.webhook_hook_id
                  const isToggling = toggling === repo.id

                  return (
                    <tr key={repo.id}>
                      <td className="px-4 py-3 font-medium">{repo.full_name}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                          active ? 'bg-green-100 text-green-800' : 'bg-muted text-muted-foreground'
                        }`}>
                          {active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => toggle(repo)}
                          disabled={isToggling}
                          className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors disabled:opacity-50 ${
                            active ? 'bg-primary' : 'bg-muted'
                          }`}
                        >
                          <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                            active ? 'translate-x-4' : 'translate-x-1'
                          }`} />
                        </button>
                      </td>
                    </tr>
                  )
                })}
          </tbody>
        </table>
        {!loading && repos.length === 0 && (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">
            No repos found. Sync repos first.
          </p>
        )}
      </div>
    </div>
  )
}
