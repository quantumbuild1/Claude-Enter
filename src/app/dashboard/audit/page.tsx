import { createServerClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

const PAGE_SIZE = 25

const ACTION_COLORS: Record<string, string> = {
  'account.connect': 'bg-blue-100 text-blue-800',
  'account.disconnect': 'bg-orange-100 text-orange-800',
  'webhook.create': 'bg-purple-100 text-purple-800',
  'webhook.delete': 'bg-orange-100 text-orange-800',
  'automation.create': 'bg-green-100 text-green-800',
  'automation.delete': 'bg-red-100 text-red-800',
  'automation.trigger': 'bg-green-100 text-green-800',
  'member.invite': 'bg-blue-100 text-blue-800',
  'member.remove': 'bg-red-100 text-red-800',
}

export default async function AuditPage({
  searchParams,
}: {
  searchParams: { page?: string }
}) {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const page = Math.max(0, Number(searchParams.page ?? '0'))
  const from = page * PAGE_SIZE
  const to = from + PAGE_SIZE - 1

  const { data: logs, count } = await supabase
    .from('audit_logs')
    .select('action, resource, ip_address, created_at, metadata', { count: 'exact' })
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .range(from, to)

  const totalPages = Math.ceil((count ?? 0) / PAGE_SIZE)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Audit Log</h1>
        <p className="text-sm text-muted-foreground mt-1">
          All actions in your workspace — {(count ?? 0).toLocaleString()} total
        </p>
      </div>

      <div className="rounded-lg border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="px-4 py-3 text-left font-medium">Action</th>
              <th className="px-4 py-3 text-left font-medium">Resource</th>
              <th className="px-4 py-3 text-left font-medium">IP</th>
              <th className="px-4 py-3 text-left font-medium">Time</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {(logs ?? []).map((log, i) => (
              <tr key={i} className="hover:bg-muted/30">
                <td className="px-4 py-3">
                  <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                    ACTION_COLORS[log.action] ?? 'bg-muted text-muted-foreground'
                  }`}>
                    {log.action}
                  </span>
                </td>
                <td className="px-4 py-3 text-muted-foreground truncate max-w-xs">{log.resource ?? '—'}</td>
                <td className="px-4 py-3 text-muted-foreground font-mono text-xs">{log.ip_address ?? '—'}</td>
                <td className="px-4 py-3 text-muted-foreground text-xs">
                  {new Date(log.created_at).toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {(logs ?? []).length === 0 && (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">No audit events yet.</p>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">
            Page {page + 1} of {totalPages}
          </span>
          <div className="flex gap-2">
            {page > 0 && (
              <a
                href={`/dashboard/audit?page=${page - 1}`}
                className="rounded-md border px-3 py-1.5 text-sm hover:bg-accent"
              >
                ← Previous
              </a>
            )}
            {page < totalPages - 1 && (
              <a
                href={`/dashboard/audit?page=${page + 1}`}
                className="rounded-md border px-3 py-1.5 text-sm hover:bg-accent"
              >
                Next →
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
