'use client'

import { useEffect, useState } from 'react'

interface Rule {
  id: string; trigger: string; action: string; config: Record<string, string>
  active: boolean; created_at: string
}

const TRIGGERS = ['push', 'pull_request', 'release', 'schedule']
const ACTIONS = ['email', 'slack', 'webhook', 'backup']

const ACTION_CONFIG_LABEL: Record<string, { key: string; label: string; placeholder: string }> = {
  email:   { key: 'email',             label: 'Email address',    placeholder: 'you@example.com' },
  slack:   { key: 'slack_webhook_url', label: 'Slack webhook URL', placeholder: 'https://hooks.slack.com/…' },
  webhook: { key: 'url',               label: 'Webhook URL',      placeholder: 'https://example.com/hook' },
  backup:  { key: '',                  label: '',                 placeholder: '' },
}

export default function AutomationsPage() {
  const [rules, setRules] = useState<Rule[]>([])
  const [loading, setLoading] = useState(true)
  const [showDialog, setShowDialog] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const [trigger, setTrigger] = useState('push')
  const [action, setAction] = useState('slack')
  const [configValue, setConfigValue] = useState('')

  async function loadRules() {
    const res = await fetch('/api/automations')
    const { rules } = await res.json()
    setRules(rules ?? [])
  }

  useEffect(() => {
    loadRules().finally(() => setLoading(false))
  }, [])

  async function createRule(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError('')

    const configKey = ACTION_CONFIG_LABEL[action]?.key
    const config = configKey ? { [configKey]: configValue } : {}

    const res = await fetch('/api/automations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trigger, action, config }),
    })
    const data = await res.json()

    if (!res.ok) {
      setError(data.error ?? 'Failed to create rule')
      setSaving(false)
      return
    }

    await loadRules()
    setShowDialog(false)
    setConfigValue('')
    setSaving(false)
  }

  async function toggleActive(rule: Rule) {
    await fetch(`/api/automations/${rule.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ active: !rule.active }),
    })
    await loadRules()
  }

  async function deleteRule() {
    if (!deleteId) return
    await fetch(`/api/automations/${deleteId}`, { method: 'DELETE' })
    setDeleteId(null)
    await loadRules()
  }

  const configField = ACTION_CONFIG_LABEL[action]

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Automations</h1>
          <p className="text-sm text-muted-foreground mt-1">Trigger actions on GitHub events</p>
        </div>
        <button
          onClick={() => setShowDialog(true)}
          className="inline-flex items-center rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
        >
          + New Rule
        </button>
      </div>

      {/* Rules list */}
      <div className="rounded-lg border divide-y">
        {loading
          ? Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="px-4 py-4">
                <div className="h-4 w-64 rounded bg-muted animate-pulse" />
              </div>
            ))
          : rules.length === 0
          ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">
              No automation rules yet. Create one to get started.
            </p>
          )
          : rules.map((rule) => (
              <div key={rule.id} className="flex items-center justify-between px-4 py-4 gap-4">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium capitalize">{rule.trigger}</span>
                    <span className="text-muted-foreground">→</span>
                    <span className="text-sm capitalize">{rule.action}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {Object.values(rule.config)[0] ?? 'No config'}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    onClick={() => toggleActive(rule)}
                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                      rule.active ? 'bg-primary' : 'bg-muted'
                    }`}
                  >
                    <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                      rule.active ? 'translate-x-4' : 'translate-x-1'
                    }`} />
                  </button>
                  <button
                    onClick={() => setDeleteId(rule.id)}
                    className="text-xs text-destructive hover:underline"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
      </div>

      {/* Create dialog */}
      {showDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-md rounded-lg bg-background border shadow-lg p-6 space-y-5">
            <h2 className="font-semibold text-lg">New Automation Rule</h2>
            <form onSubmit={createRule} className="space-y-4">
              <div className="space-y-1">
                <label className="text-sm font-medium">When (trigger)</label>
                <select
                  value={trigger}
                  onChange={(e) => setTrigger(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  {TRIGGERS.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">Then (action)</label>
                <select
                  value={action}
                  onChange={(e) => { setAction(e.target.value); setConfigValue('') }}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  {ACTIONS.map((a) => <option key={a} value={a}>{a}</option>)}
                </select>
              </div>
              {configField?.key && (
                <div className="space-y-1">
                  <label className="text-sm font-medium">{configField.label}</label>
                  <input
                    type="text"
                    required
                    value={configValue}
                    onChange={(e) => setConfigValue(e.target.value)}
                    placeholder={configField.placeholder}
                    className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  />
                </div>
              )}
              {error && <p className="text-sm text-destructive">{error}</p>}
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowDialog(false)}
                  className="rounded-md border px-4 py-2 text-sm hover:bg-accent"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  {saving ? 'Creating…' : 'Create Rule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      {deleteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-full max-w-sm rounded-lg bg-background border shadow-lg p-6 space-y-4">
            <h2 className="font-semibold">Delete rule?</h2>
            <p className="text-sm text-muted-foreground">This action cannot be undone.</p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setDeleteId(null)} className="rounded-md border px-4 py-2 text-sm hover:bg-accent">
                Cancel
              </button>
              <button onClick={deleteRule} className="rounded-md bg-destructive px-4 py-2 text-sm font-medium text-white hover:bg-destructive/90">
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
