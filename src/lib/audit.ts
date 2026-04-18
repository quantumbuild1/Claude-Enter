import { createClient } from '@supabase/supabase-js'
import { headers } from 'next/headers'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export type AuditAction =
  | 'repo.list' | 'repo.view'
  | 'file.read' | 'file.search'
  | 'commit.view'
  | 'account.connect' | 'account.disconnect'
  | 'webhook.create' | 'webhook.delete'
  | 'automation.create' | 'automation.trigger' | 'automation.delete'
  | 'member.invite' | 'member.remove'
  | 'token.revoke'

export async function auditLog(params: {
  userId: string
  accountId?: string
  action: AuditAction
  resource?: string
  metadata?: Record<string, unknown>
}): Promise<void> {
  const hdrs = headers()
  const ip = hdrs.get('x-forwarded-for')?.split(',')[0]?.trim() ?? hdrs.get('x-real-ip')

  await supabase.from('audit_logs').insert({
    user_id: params.userId,
    account_id: params.accountId,
    action: params.action,
    resource: params.resource,
    ip_address: ip,
    metadata: params.metadata ?? null,
  })
}
