# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Claude-Enter is a **GitHub Control Layer (GCL) SaaS application** built with Next.js 14 (App Router). It connects GitHub OAuth accounts, caches repository data, automates actions on GitHub events, and enforces RBAC with tiered subscription plans.

## Commands

```bash
npm run dev        # Start dev server at http://localhost:3000
npm run build      # Build production bundle
npm run lint       # Run ESLint via Next.js

npm run db:push    # Deploy Supabase migrations
npm run db:types   # Regenerate src/lib/database.types.ts from live Supabase schema
```

No test runner is configured yet.

## Environment Setup

Copy `.env.example` to `.env.local` and populate all variables. Key ones:

- `ENCRYPTION_MASTER_KEY` — generate with `openssl rand -hex 32`
- `WEBHOOK_SECRET` — must match the secret set on GitHub webhook settings
- `SUPABASE_SERVICE_ROLE_KEY` — used only server-side for audit/webhook writes (never expose to client)

## Architecture

### Request Flow

```
Browser → src/middleware.ts (auth guard)
        → Next.js API routes (src/app/api/)
        → src/lib/* (GitHub client, Supabase, RBAC, encryption)
        → Supabase (Postgres + RLS) / GitHub API / Inngest
```

### Authentication & Authorization Layers

1. **Middleware** (`src/middleware.ts`): redirects unauthenticated users; public routes are `/`, `/login`, `/signup`, `/api/auth/github/**`, `/api/webhooks/github`.
2. **RBAC** (`src/lib/rbac.ts`): owner > admin > viewer roles enforced in API handlers.
3. **RLS**: Supabase row-level security policies — every table filters by the authenticated user's ID through the account ownership chain. The service role key bypasses RLS and is used only for `audit_logs` and `webhook_events` writes.
4. **Plan limits** (`src/lib/plan-limits.ts`): checked at the API layer (free: 5 repos; pro/team: unlimited).

### GitHub OAuth & Token Storage

`/api/auth/github` → redirects to GitHub with a CSRF `state` stored in an httpOnly cookie.  
`/api/auth/github/callback` → exchanges code for token, encrypts it with AES-256-GCM (`src/lib/encryption.ts`), stores ciphertext + IV in `github_accounts`. The master key never leaves the server.

### GitHub Sync Strategy (Hybrid)

- **Webhook-driven** (real-time): `POST /api/webhooks/github` validates HMAC-SHA256 signature, stores raw payload in `webhook_events`, then enqueues an Inngest event.
- **Polling fallback** (every 15 min): `pollCommitsFunction` in `src/lib/inngest/functions.ts` covers repos without webhooks.
- **On-demand**: direct Octokit calls via `src/lib/github/client.ts` for user-initiated requests.

### Inngest Background Jobs (`src/lib/inngest/functions.ts`)

| Function | Trigger | Action |
|---|---|---|
| `commitAlertFunction` | push webhook event | Slack/email notification via Resend |
| `repoBackupFunction` | push webhook event | download tarball → Supabase Storage |
| `pollCommitsFunction` | cron every 15 min | sync commits for webhook-less repos |

Inngest receives events at `GET/POST/PUT /api/inngest`.

### Database Schema Key Points

Defined in `supabase/migrations/001_initial_schema.sql`. All tables have RLS. Notable:

- `github_accounts.encrypted_token` — AES-256-GCM ciphertext; never query raw token in plaintext outside `src/lib/encryption.ts`.
- `audit_logs` — append-only by policy (no UPDATE/DELETE); written only via service role.
- `webhook_events` — raw payloads stored for replay; written only via service role.
- A Postgres trigger `on_auth_user_created` automatically inserts into `public.users` when a Supabase auth user is created.

Indexes: `commits(repo_id, committed_at DESC)`, `repositories(account_id)`, `audit_logs(user_id, created_at DESC)`, `webhook_events(event_type, received_at DESC)`.

### Key Library Files

| File | Responsibility |
|---|---|
| `src/lib/supabase/server.ts` | Server-side Supabase client (uses cookies for session) |
| `src/lib/supabase/client.ts` | Client-side Supabase client |
| `src/lib/github/client.ts` | Octokit wrapper; decrypts token before use |
| `src/lib/github/rate-limit.ts` | Tracks GitHub API rate limit state |
| `src/lib/encryption.ts` | AES-256-GCM encrypt/decrypt using `ENCRYPTION_MASTER_KEY` |
| `src/lib/audit.ts` | Appends to `audit_logs` (IP, user, resource, action, timestamp) |
| `src/lib/rbac.ts` | Permission checks by role |
| `src/lib/plan-limits.ts` | Per-plan quota enforcement |
| `src/lib/database.types.ts` | Auto-generated; do not edit manually — run `npm run db:types` |

## Critical Conventions

- **Never expose `SUPABASE_SERVICE_ROLE_KEY` or decrypted tokens** to the client or logs.
- **Always verify HMAC signatures** before processing webhook payloads (already done in `/api/webhooks/github`).
- **All schema changes** go in a new numbered migration file under `supabase/migrations/`, then run `npm run db:push` followed by `npm run db:types` to keep types in sync.
- **Audit every privileged action** by calling `src/lib/audit.ts` — do not skip audit logging for new endpoints.
- Use the **service-role Supabase client** only for `audit_logs` and `webhook_events` writes; use the session-scoped client for all other operations so RLS applies.
