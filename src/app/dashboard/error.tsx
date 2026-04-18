'use client'

import Link from 'next/link'

export default function DashboardError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center h-64 gap-4">
      <h2 className="text-lg font-semibold">Something went wrong</h2>
      <div className="flex gap-3">
        <button onClick={reset} className="rounded-md border px-4 py-2 text-sm hover:bg-accent">
          Try again
        </button>
        <Link href="/dashboard" className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">
          Back to dashboard
        </Link>
      </div>
    </div>
  )
}
