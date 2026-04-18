-- Enable RLS on all tables by default
-- Run this in Supabase SQL editor or via supabase db push

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Add plan column to users (synced from auth.users)
CREATE TABLE IF NOT EXISTS public.users (
  id         UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email      TEXT UNIQUE NOT NULL,
  plan       TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'pro', 'team')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users_own_row" ON public.users
  USING (id = auth.uid());

-- Sync auth.users → public.users on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO public.users (id, email)
  VALUES (NEW.id, NEW.email)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- GitHub accounts
CREATE TABLE IF NOT EXISTS public.github_accounts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  github_user_id  BIGINT NOT NULL,
  github_login    TEXT NOT NULL,
  token_encrypted TEXT NOT NULL,
  token_iv        TEXT NOT NULL,
  token_type      TEXT NOT NULL DEFAULT 'oauth' CHECK (token_type IN ('oauth', 'pat')),
  scopes          TEXT[],
  expires_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, github_user_id)
);

ALTER TABLE public.github_accounts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "accounts_owner_only" ON public.github_accounts
  USING (user_id = auth.uid());

-- Repositories (cached)
CREATE TABLE IF NOT EXISTS public.repositories (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id      UUID NOT NULL REFERENCES public.github_accounts(id) ON DELETE CASCADE,
  github_repo_id  BIGINT NOT NULL,
  owner           TEXT NOT NULL,
  name            TEXT NOT NULL,
  full_name       TEXT NOT NULL,
  private         BOOLEAN NOT NULL DEFAULT FALSE,
  default_branch  TEXT NOT NULL DEFAULT 'main',
  language        TEXT,
  webhook_hook_id BIGINT,
  last_synced_at  TIMESTAMPTZ,
  metadata        JSONB,
  UNIQUE (account_id, github_repo_id)
);

ALTER TABLE public.repositories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "repos_via_account" ON public.repositories
  USING (
    account_id IN (
      SELECT id FROM public.github_accounts WHERE user_id = auth.uid()
    )
  );

-- Commits (cached)
CREATE TABLE IF NOT EXISTS public.commits (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  repo_id      UUID NOT NULL REFERENCES public.repositories(id) ON DELETE CASCADE,
  sha          TEXT NOT NULL,
  author       TEXT,
  message      TEXT,
  committed_at TIMESTAMPTZ,
  url          TEXT,
  UNIQUE (repo_id, sha)
);

ALTER TABLE public.commits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "commits_via_repo" ON public.commits
  USING (
    repo_id IN (
      SELECT r.id FROM public.repositories r
      JOIN public.github_accounts a ON a.id = r.account_id
      WHERE a.user_id = auth.uid()
    )
  );

-- Webhook events (append-only)
CREATE TABLE IF NOT EXISTS public.webhook_events (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id  UUID REFERENCES public.github_accounts(id) ON DELETE SET NULL,
  repo_id     UUID REFERENCES public.repositories(id) ON DELETE SET NULL,
  event_type  TEXT NOT NULL,
  delivery_id TEXT,
  payload     JSONB NOT NULL,
  processed   BOOLEAN NOT NULL DEFAULT FALSE,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY;
-- webhook_events inserted by service role only; no user reads in MVP

-- Audit logs (immutable — no UPDATE/DELETE)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID REFERENCES public.users(id) ON DELETE SET NULL,
  account_id UUID REFERENCES public.github_accounts(id) ON DELETE SET NULL,
  action     TEXT NOT NULL,
  resource   TEXT,
  ip_address INET,
  metadata   JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "audit_owner_read" ON public.audit_logs FOR SELECT
  USING (user_id = auth.uid());
-- No INSERT policy for users — written via service role only
-- No UPDATE or DELETE — append only

-- Team members (RBAC)
CREATE TABLE IF NOT EXISTS public.team_members (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id   UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  member_id  UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  role       TEXT NOT NULL DEFAULT 'viewer' CHECK (role IN ('owner', 'admin', 'viewer')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (owner_id, member_id)
);

ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "team_owner_manage" ON public.team_members
  USING (owner_id = auth.uid() OR member_id = auth.uid());

-- Automation rules
CREATE TABLE IF NOT EXISTS public.automation_rules (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  repo_id    UUID REFERENCES public.repositories(id) ON DELETE CASCADE,
  trigger    TEXT NOT NULL CHECK (trigger IN ('push', 'pull_request', 'release', 'schedule')),
  action     TEXT NOT NULL CHECK (action IN ('email', 'slack', 'webhook', 'backup')),
  config     JSONB NOT NULL DEFAULT '{}',
  active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.automation_rules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "automations_owner_only" ON public.automation_rules
  USING (user_id = auth.uid());

-- Indexes for common queries
CREATE INDEX idx_commits_repo_committed ON public.commits (repo_id, committed_at DESC);
CREATE INDEX idx_repos_account ON public.repositories (account_id);
CREATE INDEX idx_audit_user_created ON public.audit_logs (user_id, created_at DESC);
CREATE INDEX idx_webhook_events_type ON public.webhook_events (event_type, received_at DESC);
