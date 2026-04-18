export type Role = 'owner' | 'admin' | 'viewer'

const PERMISSIONS: Record<Role, string[]> = {
  owner: [
    'accounts.connect', 'accounts.disconnect', 'accounts.list',
    'repos.list', 'repos.view', 'files.read', 'commits.view',
    'automations.create', 'automations.delete', 'automations.view',
    'members.invite', 'members.remove', 'members.list',
    'audit.view', 'billing.manage', 'webhooks.manage',
  ],
  admin: [
    'accounts.list',
    'repos.list', 'repos.view', 'files.read', 'commits.view',
    'automations.create', 'automations.delete', 'automations.view',
    'members.list',
    'audit.view', 'webhooks.manage',
  ],
  viewer: [
    'accounts.list',
    'repos.list', 'repos.view', 'files.read', 'commits.view',
    'automations.view',
    'members.list',
  ],
}

export function can(role: Role, permission: string): boolean {
  return PERMISSIONS[role]?.includes(permission) ?? false
}

export function assertCan(role: Role, permission: string): void {
  if (!can(role, permission)) {
    throw new Error(`Role '${role}' cannot perform '${permission}'`)
  }
}
