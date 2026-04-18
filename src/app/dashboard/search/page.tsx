'use client'

import { useState, useEffect, useRef } from 'react'

interface SearchResult {
  name: string
  path: string
  html_url: string
  repository: { full_name: string }
  text_matches?: Array<{ fragment: string }>
}

interface Account { id: string; github_login: string }

export default function SearchPage() {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [accountId, setAccountId] = useState('')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    fetch('/api/accounts')
      .then((r) => r.json())
      .then(({ accounts }) => {
        setAccounts(accounts ?? [])
        if (accounts?.length) setAccountId(accounts[0].id)
      })
    inputRef.current?.focus()
  }, [])

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    if (!query.trim() || !accountId) return
    setLoading(true)
    setSearched(true)
    const res = await fetch(`/api/search?q=${encodeURIComponent(query)}&accountId=${accountId}`)
    const { results, total } = await res.json()
    setResults(results ?? [])
    setTotal(total ?? 0)
    setLoading(false)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Code Search</h1>
        <p className="text-sm text-muted-foreground mt-1">Search across all repos in a connected account</p>
      </div>

      <form onSubmit={handleSearch} className="flex gap-3">
        {accounts.length > 1 && (
          <select
            value={accountId}
            onChange={(e) => setAccountId(e.target.value)}
            className="rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.github_login}</option>
            ))}
          </select>
        )}
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search code…"
          className="flex-1 rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        />
        <button
          type="submit"
          disabled={loading || !query.trim()}
          className="inline-flex items-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {loading ? 'Searching…' : 'Search'}
        </button>
      </form>

      {searched && (
        <p className="text-sm text-muted-foreground">
          {loading ? 'Searching…' : `${total.toLocaleString()} results`}
        </p>
      )}

      <div className="space-y-3">
        {results.map((r) => (
          <div key={r.html_url} className="rounded-lg border bg-card p-4 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <a
                  href={r.html_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm font-medium text-primary hover:underline"
                >
                  {r.path}
                </a>
                <span className="ml-2 text-xs text-muted-foreground">{r.repository.full_name}</span>
              </div>
            </div>
            {r.text_matches?.map((match, i) => (
              <pre key={i} className="text-xs bg-muted rounded p-2 overflow-x-auto whitespace-pre-wrap">
                {match.fragment}
              </pre>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
