import { redirect } from 'next/navigation'
import { createServerClient } from '@/lib/supabase/server'
import { PLAN_LIMITS, type Plan } from '@/lib/plan-limits'
import BillingClient from './billing-client'

export default async function BillingPage() {
  const supabase = createServerClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: userData } = await supabase
    .from('users')
    .select('plan, stripe_customer_id')
    .eq('id', user.id)
    .single()

  const plan: Plan = (userData?.plan as Plan) ?? 'free'
  const hasSubscription = !!userData?.stripe_customer_id

  // Fetch usage for current plan
  const { data: accounts } = await supabase
    .from('github_accounts')
    .select('id')
    .eq('user_id', user.id)

  const accountIds = (accounts ?? []).map((a) => a.id)

  const { count: repoCount } = await supabase
    .from('repositories')
    .select('id', { count: 'exact', head: true })
    .in('account_id', accountIds.length ? accountIds : ['_none_'])

  const { count: ruleCount } = await supabase
    .from('automation_rules')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id)

  const usage = {
    accounts: accounts?.length ?? 0,
    repos: repoCount ?? 0,
    automations: ruleCount ?? 0,
  }

  return (
    <BillingClient
      currentPlan={plan}
      hasSubscription={hasSubscription}
      usage={usage}
      planLimits={PLAN_LIMITS}
    />
  )
}
