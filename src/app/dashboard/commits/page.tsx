'use client'

import { useEffect, useState } from 'react'
import { formatDistanceToNow } from 'date-fns'

interface Commit {
  id: string; sha: string; author: string | null; message: string | null
  committed_at: string | null; url: string | null
  repositories: { owner: string; name: string } | null
}

export default function CommitsPage() {
  const [commits, setCommits] = useState<Commit[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/commits?limit=50')
      .then((r) => r.json())
      .then(({ commits }) => setCommits(commits ?? []))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Commits</h1>
        <p className="text-sm text-muted-foreground mt-1">Recent activity across all repos</p>
      </div>

      <div className="rounded-lg border divide-y">
        {loading
          ? Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4 px-4 py-4">
                <div className="h-8 w-8 rounded-full bg-muted animate-pulse shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-2/3 rounded bg-muted animate-pulse" />
                  <div className="h-3 w-1/3 rounded bg-muted animate-pulse" />
                </div>
              </div>
            ))
          : commits.map((c) => {
              const initials = (c.author ?? '?').slice(0, 2).toUpperCase()
              const repoLabel = c.repositories
                ? `${c.repositories.owner}/${c.repositories.name}`
                : null

              return (
                <div key={c.id} className="flex items-start gap-4 px-4 py-4">
                  <div className="h-8 w-8 shrink-0 rounded-full bg-primary/10 flex items-center justify-center text-xs font-semibold text-primary">
                    {initials}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium line-clamp-1">
                      {c.message ?? '(no message)'}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      <span className="text-xs text-muted-foreground">{c.author ?? 'unknown'}</span>
                      {repoLabel && (
                        <span className="inline-flex rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                          {repoLabel}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-xs text-muted-foreground shrink-0 flex flex-col items-end gap-1">
                    {c.committed_at && (
                      <span>{formatDistanceToNow(new Date(c.committed_at), { addSuffix: true })}</span>
                    )}
                    {c.url && (
                      <a href={c.url} target="_blank" rel="noreferrer" className="text-primary hover:underline font-mono">
                        {c.sha.slice(0, 7)}
                      </a>
                    )}
                  </div>
                </div>
              )
            })}

        {!loading && commits.length === 0 && (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">
            No commits cached yet. Sync your repos first.
          </p>
        )}
      </div>
    </div>
  )
}
