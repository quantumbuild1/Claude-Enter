'use client'

import { useEffect, useState } from 'react'

interface Member {
  id: string; member_id: string; role: 'admin' | 'viewer'; created_at: string
  users: { email: string } | null
}

export default function TeamPage() {
  const [members, setMembers] = useState<Member[]>([])
  const [loading, setLoading] = useState(true)
  const [showInvite, setShowInvite] = useState(false)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<'admin' | 'viewer'>('viewer')
  const [inviting, setInviting] = useState(false)
  const [error, setError] = useState('')
  const [deleteId, setDeleteId] = useState<string | null>(null)

  async function loadMembers() {
    const res = await fetch('/api/team')
    const { members } = await res.json()
    setMembers(members ?? [])
  }

  useEffect(() => {
    loadMembers().finally(() => setLoading(false))
  }, [])

  async function invite(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setInviting(true)
    const res = await fetch('/api/team', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, role }),
    })
    const data = await res.json()
    if (!res.ok) {
      setError(data.error ?? 'Invite failed')
      setInviting(false)
      return
    }
    await loadMembers()
    setShowInvite(false)
    setEmail('')
    setInviting(false)
  }

  async function changeRole(memberId: string, newRole: string) {
    await fetch(`/api/team/${memberId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: newRole }),
    })
    await loadMembers()
  }

  async function removeMember() {
    if (!deleteId) return
    await fetch(`/api/team/${deleteId}`, { method: 'DELETE' })
    setDeleteId(null)
    await loadMembers()
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Team</h1>
          <p className="text-sm text-muted-foreground mt-1">Manage access to your workspace</p>
        </div>
        <button
          onClick={() => setShowInvite(true)}
          className="inline-flex items-center rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          Invite Member
        </button>
      </div>

      <div className="rounded-lg border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="px-4 py-3 text-left font-medium">Email</th>
              <th className="px-4 py-3 text-left font-medium">Role</th>
              <th className="px-4 py-3 text-left font-medium">Joined</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {loading
              ? Array.from({ length: 3 }).map((_, i) => (
                  <tr key={i}>
                    <td className="px-4 py-3"><div className="h-4 w-48 rounded bg-muted animate-pulse" /></td>
                    <td className="px-4 py-3"><div className="h-4 w-20 rounded bg-muted animate-pulse" /></td>
                    <td className="px-4 py-3"><div className="h-4 w-24 rounded bg-muted animate-pulse" /></td>
                    <td />
                  </tr>
                ))
              : members.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-3">{m.users?.email ?? m.member_id}</td>
                    <td className="px-4 py-3">
                      <select
                        value={m.role}
                        onChange={(e) => changeRole(m.id, e.target.value)}
                        className="rounded border border-input bg-background px-2 py-1 text-xs"
                      >
                        <option value="viewer">viewer</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">
                      {new Date(m.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => setDeleteId(m.id)} className="text-xs text-destructive hover:underline">
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
          </tbody>
        </table>
        {!loading && members.length === 0 && (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">
            No team members yet. Invite someone to collaborate.
          </p>
        )}
      </div>

      {/* Invite dialog */}
      {showInvite && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-lg bg-background border shadow-lg p-6 space-y-4">
            <h2 className="font-semibold">Invite Team Member</h2>
            <form onSubmit={invite} className="space-y-4">
              <div className="space-y-1">
                <label className="text-sm font-medium">Email</label>
                <input
                  type="email" required value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="colleague@example.com"
                  className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Role</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as 'admin' | 'viewer')}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="viewer">Viewer — read only</option>
                  <option value="admin">Admin — manage repos &amp; automations</option>
                </select>
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setShowInvite(false)} className="rounded-md border px-4 py-2 text-sm hover:bg-accent">
                  Cancel
                </button>
                <button type="submit" disabled={inviting} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
                  {inviting ? 'Inviting…' : 'Invite'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Remove confirmation */}
      {deleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-lg bg-background border shadow-lg p-6 space-y-4">
            <h2 className="font-semibold">Remove member?</h2>
            <p className="text-sm text-muted-foreground">They will lose all access to your workspace.</p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setDeleteId(null)} className="rounded-md border px-4 py-2 text-sm hover:bg-accent">Cancel</button>
              <button onClick={removeMember} className="rounded-md bg-destructive px-4 py-2 text-sm font-medium text-white hover:bg-destructive/90">Remove</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
