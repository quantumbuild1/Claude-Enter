import Link from 'next/link'

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <header className="border-b">
        <div className="container flex h-14 items-center justify-between">
          <span className="font-semibold">GitHub Control Layer</span>
          <div className="flex items-center gap-3">
            <Link href="/login" className="text-sm text-muted-foreground hover:text-foreground">
              Sign in
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Get started free
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="container py-24 text-center space-y-6">
        <div className="inline-flex items-center rounded-full border px-3 py-1 text-xs text-muted-foreground">
          Multi-account GitHub management
        </div>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl md:text-6xl">
          One dashboard for all<br />your GitHub accounts
        </h1>
        <p className="mx-auto max-w-xl text-lg text-muted-foreground">
          Connect multiple GitHub accounts, monitor commits across repos, search code, and automate alerts — without switching tabs.
        </p>
        <div className="flex items-center justify-center gap-4">
          <Link
            href="/signup"
            className="inline-flex items-center rounded-md bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground shadow hover:bg-primary/90"
          >
            Start for free
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center rounded-md border px-6 py-2.5 text-sm font-semibold hover:bg-accent"
          >
            Sign in
          </Link>
        </div>
      </section>

      {/* Features */}
      <section className="container py-16">
        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              title: 'Multi-Account View',
              description: 'Connect OAuth or PAT tokens for as many GitHub accounts as you need. Switch between them instantly.',
            },
            {
              title: 'Unified Commit Feed',
              description: 'See every commit across all your repos in one chronological feed. No more tab-switching.',
            },
            {
              title: 'No-Code Automation',
              description: 'Trigger Slack alerts, email notifications, or repo backups on push events — zero code required.',
            },
          ].map((f) => (
            <div key={f.title} className="rounded-lg border bg-card p-6 space-y-2">
              <h3 className="font-semibold">{f.title}</h3>
              <p className="text-sm text-muted-foreground">{f.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing teaser */}
      <section className="container py-16 border-t">
        <h2 className="text-2xl font-bold text-center mb-10">Simple pricing</h2>
        <div className="grid gap-6 md:grid-cols-3 max-w-3xl mx-auto">
          {[
            { name: 'Free', price: '$0', items: ['1 GitHub account', '5 repos', '7-day history'] },
            { name: 'Pro', price: '$19/mo', items: ['5 accounts', 'Unlimited repos', 'Automations + webhooks'], highlight: true },
            { name: 'Team', price: '$79/mo', items: ['Unlimited accounts', '10 seats', 'Audit log + RBAC'] },
          ].map((p) => (
            <div
              key={p.name}
              className={`rounded-lg border p-6 space-y-4 ${p.highlight ? 'border-primary shadow-md' : ''}`}
            >
              <div>
                <div className="font-semibold">{p.name}</div>
                <div className="text-2xl font-bold">{p.price}</div>
              </div>
              <ul className="space-y-1.5">
                {p.items.map((item) => (
                  <li key={item} className="text-sm text-muted-foreground flex items-center gap-2">
                    <span className="text-primary">✓</span> {item}
                  </li>
                ))}
              </ul>
              <Link
                href="/signup"
                className={`inline-flex w-full items-center justify-center rounded-md px-4 py-2 text-sm font-medium ${
                  p.highlight
                    ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                    : 'border hover:bg-accent'
                }`}
              >
                Get started
              </Link>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
