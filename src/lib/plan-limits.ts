export type Plan = 'free' | 'pro' | 'team'

interface PlanLimits {
  accounts: number      // -1 = unlimited
  repos: number
  automations: number
  history_days: number
  api_access: boolean
  team_seats: number
}

export const PLAN_LIMITS: Record<Plan, PlanLimits> = {
  free: {
    accounts: 1,
    repos: 5,
    automations: 0,
    history_days: 7,
    api_access: false,
    team_seats: 1,
  },
  pro: {
    accounts: 5,
    repos: -1,
    automations: 50,
    history_days: 365,
    api_access: true,
    team_seats: 1,
  },
  team: {
    accounts: -1,
    repos: -1,
    automations: -1,
    history_days: -1,
    api_access: true,
    team_seats: 10,
  },
}

export class PlanLimitError extends Error {
  constructor(public feature: string, public plan: Plan) {
    super(`Plan limit reached for '${feature}' on '${plan}' plan. Upgrade to continue.`)
  }
}

export async function checkLimit(
  userId: string,
  feature: keyof PlanLimits,
  getCurrentUsage: (userId: string) => Promise<number>
): Promise<void> {
  const { createClient } = await import('@supabase/supabase-js')
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const { data } = await supabase
    .from('users')
    .select('plan')
    .eq('id', userId)
    .single()

  const plan: Plan = (data?.plan as Plan) ?? 'free'
  const limit = PLAN_LIMITS[plan][feature]

  if (limit === -1 || typeof limit === 'boolean') return

  const current = await getCurrentUsage(userId)
  if (current >= (limit as number)) throw new PlanLimitError(String(feature), plan)
}
