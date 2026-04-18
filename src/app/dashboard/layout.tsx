import { redirect } from 'next/navigation'
import Link from 'next/link'
import { createServerClient } from '@/lib/supabase/server'

const NAV = [
  { href: '/dashboard', label: 'Overview' },
  { href: '/dashboard/repos', label: 'Repositories' },
  { href: '/dashboard/commits', label: 'Commits' },
  { href: '/dashboard/search', label: 'Search' },
  { href: '/dashboard/automations', label: 'Automations' },
  { href: '/dashboard/webhooks', label: 'Webhooks' },
  { href: '/dashboard/team', label: 'Team' },
  { href: '/dashboard/audit', label: 'Audit Log' },
  { href: '/dashboard/billing', label: 'Billing' },
]

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const { data: accounts } = await supabase
    .from('github_accounts')
    .select('id')
    .eq('user_id', user.id)
    .limit(1)

  const hasGitHubAccount = (accounts ?? []).length > 0

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside className="w-56 shrink-0 border-r bg-muted/30 flex flex-col">
        <div className="h-14 flex items-center px-4 border-b font-semibold text-sm">
          GCL
        </div>
        <nav className="flex-1 px-2 py-3 space-y-0.5">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="p-3 border-t">
          <form action="/api/auth/signout" method="POST">
            <button
              type="submit"
              className="w-full rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground text-left"
            >
              Sign out
            </button>
          </form>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* GitHub connection banner */}
        {!hasGitHubAccount && (
          <div className="border-b bg-yellow-50 border-yellow-200 px-6 py-3 text-sm text-yellow-800 flex items-center justify-between">
            <span>No GitHub account connected.</span>
            <a
              href="/api/auth/github"
              className="font-medium underline underline-offset-2 hover:no-underline"
            >
              Connect GitHub →
            </a>
          </div>
        )}
        <div className="flex-1 p-6">
          {children}
        </div>
      </main>
    </div>
  )
}
