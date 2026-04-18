'use client'

import { useState } from 'react'
import { useSearchParams } from 'next/navigation'
import type { Plan } from '@/lib/plan-limits'

interface Props {
  currentPlan: Plan
  hasSubscription: boolean
  usage: { accounts: number; repos: number; automations: number }
  planLimits: Record<Plan, { accounts: number; repos: number; automations: number; history_days: number; api_access: boolean; team_seats: number }>
}

const PLANS: { key: Plan; name: string; price: string }[] = [
  { key: 'free',  name: 'Free',  price: '$0/mo' },
  { key: 'pro',   name: 'Pro',   price: '$19/mo' },
  { key: 'team',  name: 'Team',  price: '$79/mo' },
]

function limitLabel(val: number): string {
  return val === -1 ? '∞' : String(val)
}

function UsageBar({ used, limit }: { used: number; limit: number }) {
  if (limit === -1) return <span className="text-xs text-muted-foreground">{used} used (unlimited)</span>
  const pct = Math.min(100, Math.round((used / limit) * 100))
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>{used} / {limit}</span>
        <span>{pct}%</span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
        <div
          className={`h-full rounded-full ${pct >= 90 ? 'bg-destructive' : 'bg-primary'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  )
}

export default function BillingClient({ currentPlan, hasSubscription, usage, planLimits }: Props) {
  const searchParams = useSearchParams()
  const success = searchParams.get('success')
  const [upgrading, setUpgrading] = useState<Plan | null>(null)
  const [portal, setPortal] = useState(false)

  async function upgrade(plan: Plan) {
    if (plan === 'free' || plan === currentPlan) return
    setUpgrading(plan)
    const res = await fetch('/api/billing/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan }),
    })
    const { url } = await res.json()
    if (url) window.location.href = url
    setUpgrading(null)
  }

  async function openPortal() {
    setPortal(true)
    const res = await fetch('/api/billing/portal', { method: 'POST' })
    const { url } = await res.json()
    if (url) window.location.href = url
    setPortal(false)
  }

  const limits = planLimits[currentPlan]

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Billing</h1>
        <p className="text-sm text-muted-foreground mt-1">Manage your plan and usage</p>
      </div>

      {success && (
        <div className="rounded-md bg-green-50 border border-green-200 px-4 py-3 text-sm text-green-800">
          Plan upgraded successfully! Your new features are active.
        </div>
      )}

      {/* Current usage */}
      <div className="rounded-lg border bg-card p-6 space-y-4">
        <h2 className="font-semibold">Current Usage</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground uppercase">GitHub Accounts</p>
            <UsageBar used={usage.accounts} limit={limits.accounts} />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground uppercase">Repositories</p>
            <UsageBar used={usage.repos} limit={limits.repos} />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground uppercase">Automations</p>
            <UsageBar used={usage.automations} limit={limits.automations} />
          </div>
        </div>
        {hasSubscription && (
          <div className="pt-2">
            <button
              onClick={openPortal}
              disabled={portal}
              className="text-sm text-primary hover:underline disabled:opacity-50"
            >
              {portal ? 'Opening…' : 'Manage or cancel subscription →'}
            </button>
          </div>
        )}
      </div>

      {/* Plan cards */}
      <div className="grid gap-4 md:grid-cols-3">
        {PLANS.map(({ key, name, price }) => {
          const isCurrent = key === currentPlan
          const lim = planLimits[key]

          return (
            <div
              key={key}
              className={`rounded-lg border p-6 space-y-5 ${isCurrent ? 'border-primary ring-1 ring-primary' : ''}`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{name}</span>
                  {isCurrent && (
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                      Current
                    </span>
                  )}
                </div>
                <p className="text-2xl font-bold mt-1">{price}</p>
              </div>

              <ul className="space-y-2 text-sm">
                {[
                  `${limitLabel(lim.accounts)} GitHub account${lim.accounts !== 1 ? 's' : ''}`,
                  `${limitLabel(lim.repos)} repos`,
                  `${limitLabel(lim.automations)} automations`,
                  lim.history_days === -1 ? 'Unlimited history' : `${lim.history_days}-day history`,
                  lim.api_access ? 'REST API access' : null,
                  lim.team_seats > 1 ? `${limitLabel(lim.team_seats)} team seats` : null,
                ]
                  .filter(Boolean)
                  .map((item) => (
                    <li key={item!} className="flex items-center gap-2 text-muted-foreground">
                      <span className="text-primary">✓</span> {item}
                    </li>
                  ))}
              </ul>

              <button
                onClick={() => upgrade(key)}
                disabled={isCurrent || key === 'free' || upgrading === key}
                className={`w-full rounded-md px-4 py-2 text-sm font-medium ${
                  isCurrent || key === 'free'
                    ? 'border cursor-default opacity-50'
                    : 'bg-primary text-primary-foreground hover:bg-primary/90'
                } disabled:opacity-50`}
              >
                {isCurrent ? 'Current plan' : key === 'free' ? 'Downgrade via portal' : upgrading === key ? 'Redirecting…' : `Upgrade to ${name}`}
              </button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
