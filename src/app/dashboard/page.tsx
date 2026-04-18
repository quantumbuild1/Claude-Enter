import { createServerClient } from '@/lib/supabase/server'

export default async function DashboardPage() {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return null

  const [
    { count: accountCount },
    { count: repoCount },
    { count: commitCount },
    { count: ruleCount },
    { data: recentLogs },
  ] = await Promise.all([
    supabase.from('github_accounts').select('id', { count: 'exact', head: true }).eq('user_id', user.id),
    supabase
      .from('repositories')
      .select('id', { count: 'exact', head: true })
      .in('account_id', (await supabase.from('github_accounts').select('id').eq('user_id', user.id)).data?.map(a => a.id) ?? []),
    supabase
      .from('commits')
      .select('id', { count: 'exact', head: true })
      .gte('committed_at', new Date(Date.now() - 7 * 86400_000).toISOString()),
    supabase.from('automation_rules').select('id', { count: 'exact', head: true }).eq('user_id', user.id).eq('active', true),
    supabase
      .from('audit_logs')
      .select('action, resource, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(5),
  ])

  const stats = [
    { label: 'GitHub Accounts', value: accountCount ?? 0 },
    { label: 'Repositories', value: repoCount ?? 0 },
    { label: 'Commits (7 days)', value: commitCount ?? 0 },
    { label: 'Active Rules', value: ruleCount ?? 0 },
  ]

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Overview</h1>
        <p className="text-sm text-muted-foreground mt-1">Your GitHub activity at a glance.</p>
      </div>

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-lg border bg-card p-5 space-y-1">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">{s.label}</p>
            <p className="text-3xl font-bold">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Recent activity */}
      <div className="rounded-lg border bg-card">
        <div className="px-5 py-4 border-b">
          <h2 className="font-semibold text-sm">Recent Activity</h2>
        </div>
        {!recentLogs || recentLogs.length === 0 ? (
          <p className="px-5 py-6 text-sm text-muted-foreground">No activity yet.</p>
        ) : (
          <ul className="divide-y">
            {recentLogs.map((log, i) => (
              <li key={i} className="flex items-center justify-between px-5 py-3">
                <div>
                  <span className="text-sm font-mono text-muted-foreground">{log.action}</span>
                  {log.resource && (
                    <span className="ml-2 text-sm text-foreground">{log.resource}</span>
                  )}
                </div>
                <span className="text-xs text-muted-foreground">
                  {new Date(log.created_at).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
