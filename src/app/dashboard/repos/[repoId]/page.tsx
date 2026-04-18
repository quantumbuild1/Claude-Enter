'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'

type TabKey = 'files' | 'commits'

interface FileEntry { name: string; path: string; type: 'file' | 'dir'; size?: number }
interface Commit {
  sha: string; author: string | null; message: string | null
  committed_at: string | null; url: string | null
}

export default function RepoDetailPage() {
  const { repoId } = useParams<{ repoId: string }>()
  const [tab, setTab] = useState<TabKey>('files')
  const [path, setPath] = useState('')
  const [files, setFiles] = useState<FileEntry[]>([])
  const [commits, setCommits] = useState<Commit[]>([])
  const [loadingFiles, setLoadingFiles] = useState(false)
  const [loadingCommits, setLoadingCommits] = useState(false)

  useEffect(() => {
    setLoadingFiles(true)
    fetch(`/api/repos/${repoId}/files?path=${encodeURIComponent(path)}`)
      .then((r) => r.json())
      .then(({ contents }) => {
        setFiles(Array.isArray(contents) ? contents : [])
      })
      .finally(() => setLoadingFiles(false))
  }, [repoId, path])

  useEffect(() => {
    if (tab !== 'commits') return
    setLoadingCommits(true)
    fetch(`/api/commits?repoId=${repoId}`)
      .then((r) => r.json())
      .then(({ commits }) => setCommits(commits ?? []))
      .finally(() => setLoadingCommits(false))
  }, [tab, repoId])

  return (
    <div className="space-y-6">
      <div className="flex gap-1 border-b">
        {(['files', 'commits'] as TabKey[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium capitalize border-b-2 -mb-px transition-colors ${
              tab === t
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'files' && (
        <div className="space-y-3">
          {path && (
            <button
              onClick={() => setPath(path.includes('/') ? path.split('/').slice(0, -1).join('/') : '')}
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              ← Back
            </button>
          )}
          <div className="rounded-lg border overflow-hidden">
            {loadingFiles
              ? Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="px-4 py-3 border-b last:border-0">
                    <div className="h-4 w-48 rounded bg-muted animate-pulse" />
                  </div>
                ))
              : files.map((f) => (
                  <div key={f.path} className="flex items-center gap-3 px-4 py-3 border-b last:border-0 hover:bg-muted/30">
                    <span className="text-muted-foreground text-sm">{f.type === 'dir' ? '📁' : '📄'}</span>
                    {f.type === 'dir' ? (
                      <button
                        onClick={() => setPath(f.path)}
                        className="text-sm text-primary hover:underline"
                      >
                        {f.name}
                      </button>
                    ) : (
                      <span className="text-sm">{f.name}</span>
                    )}
                    {f.size != null && (
                      <span className="ml-auto text-xs text-muted-foreground">{f.size} B</span>
                    )}
                  </div>
                ))}
            {!loadingFiles && files.length === 0 && (
              <p className="px-4 py-6 text-sm text-muted-foreground">Empty directory.</p>
            )}
          </div>
        </div>
      )}

      {tab === 'commits' && (
        <div className="rounded-lg border divide-y">
          {loadingCommits
            ? Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="px-4 py-4">
                  <div className="h-4 w-64 rounded bg-muted animate-pulse mb-2" />
                  <div className="h-3 w-32 rounded bg-muted animate-pulse" />
                </div>
              ))
            : commits.map((c) => (
                <div key={c.sha} className="px-4 py-4">
                  <p className="text-sm font-medium line-clamp-1">{c.message ?? '(no message)'}</p>
                  <div className="flex items-center gap-3 mt-1">
                    <span className="text-xs text-muted-foreground">{c.author ?? 'unknown'}</span>
                    {c.committed_at && (
                      <span className="text-xs text-muted-foreground">
                        {new Date(c.committed_at).toLocaleString()}
                      </span>
                    )}
                    {c.url && (
                      <a href={c.url} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline ml-auto">
                        {c.sha.slice(0, 7)}
                      </a>
                    )}
                  </div>
                </div>
              ))}
          {!loadingCommits && commits.length === 0 && (
            <p className="px-4 py-6 text-sm text-muted-foreground">No commits cached yet. Sync this repo first.</p>
          )}
        </div>
      )}
    </div>
  )
}
