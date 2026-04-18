export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export interface Database {
  public: {
    Tables: {
      users: {
        Row: { id: string; email: string; plan: 'free' | 'pro' | 'team'; stripe_customer_id: string | null; created_at: string }
        Insert: { id: string; email: string; plan?: 'free' | 'pro' | 'team'; stripe_customer_id?: string | null; created_at?: string }
        Update: { plan?: 'free' | 'pro' | 'team'; stripe_customer_id?: string | null }
      }
      github_accounts: {
        Row: {
          id: string; user_id: string; github_user_id: number; github_login: string
          token_encrypted: string; token_iv: string; token_type: 'oauth' | 'pat'
          scopes: string[] | null; expires_at: string | null; created_at: string
        }
        Insert: Omit<Database['public']['Tables']['github_accounts']['Row'], 'id' | 'created_at'> & { id?: string; created_at?: string }
        Update: Partial<Database['public']['Tables']['github_accounts']['Insert']>
      }
      repositories: {
        Row: {
          id: string; account_id: string; github_repo_id: number; owner: string; name: string
          full_name: string; private: boolean; default_branch: string; language: string | null
          webhook_hook_id: number | null; last_synced_at: string | null; metadata: Json | null
        }
        Insert: Omit<Database['public']['Tables']['repositories']['Row'], 'id'> & { id?: string }
        Update: Partial<Database['public']['Tables']['repositories']['Insert']>
      }
      commits: {
        Row: {
          id: string; repo_id: string; sha: string; author: string | null
          message: string | null; committed_at: string | null; url: string | null
        }
        Insert: Omit<Database['public']['Tables']['commits']['Row'], 'id'> & { id?: string }
        Update: Partial<Database['public']['Tables']['commits']['Insert']>
      }
      webhook_events: {
        Row: {
          id: string; account_id: string | null; repo_id: string | null; event_type: string
          delivery_id: string | null; payload: Json; processed: boolean; received_at: string
        }
        Insert: Omit<Database['public']['Tables']['webhook_events']['Row'], 'id' | 'received_at'> & { id?: string; received_at?: string }
        Update: { processed?: boolean }
      }
      audit_logs: {
        Row: {
          id: string; user_id: string | null; account_id: string | null; action: string
          resource: string | null; ip_address: string | null; metadata: Json | null; created_at: string
        }
        Insert: Omit<Database['public']['Tables']['audit_logs']['Row'], 'id' | 'created_at'> & { id?: string; created_at?: string }
        Update: never
      }
      team_members: {
        Row: { id: string; owner_id: string; member_id: string; role: 'owner' | 'admin' | 'viewer'; created_at: string }
        Insert: Omit<Database['public']['Tables']['team_members']['Row'], 'id' | 'created_at'> & { id?: string; created_at?: string }
        Update: { role?: 'owner' | 'admin' | 'viewer' }
      }
      automation_rules: {
        Row: {
          id: string; user_id: string; repo_id: string | null
          trigger: 'push' | 'pull_request' | 'release' | 'schedule'
          action: 'email' | 'slack' | 'webhook' | 'backup'
          config: Json; active: boolean; created_at: string
        }
        Insert: Omit<Database['public']['Tables']['automation_rules']['Row'], 'id' | 'created_at'> & { id?: string; created_at?: string }
        Update: Partial<Database['public']['Tables']['automation_rules']['Insert']>
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: Record<string, never>
  }
}
