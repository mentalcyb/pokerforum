# Database (Supabase / PostgreSQL)

Each file is an idempotent migration: safe to re-run, applied by hand in the Supabase SQL Editor.
The core tables (`profiles`, `posts`, `replies`, `categories`, `messages`, `tournaments`) were created
in the Supabase dashboard before this folder existed; their access rules are set by the files below.

## Security model

- **Row Level Security is on for every table.** Server-only tables have RLS on and *no* policies,
  so only the service role (Next.js API routes) can touch them: `concierge_*`, `poker_table_secrets`,
  `poker_hands`, `profile_private`, `rate_events`, `user_sessions`, `app_events`, `tournament_submissions`.
- **Public read, own write:** `profiles`, `posts`, `replies` — anyone reads; members insert/update only
  rows whose `user_id` is their own; admins/moderators delete.
- **Roles are locked in the database** (`lock_roles.sql`, `stream_approvers.sql`): `is_admin`,
  `is_moderator`, `is_banned`, `can_approve_streams` change only through the service role, after the
  API has checked the caller (`src/lib/adminAuth.ts`, `src/lib/ownerAuth.ts`).
- **Personal data** (IP addresses, login history) lives only in server-only tables and is shown to the
  site owner (`OWNER_EMAIL`) alone.

## Files, in the order they were applied

| File | What it adds |
|---|---|
| `security_setup.sql`, `user_sessions.sql` | login / IP log (owner-only Security tab) |
| `recommended_indexes.sql` | indexes for the forum lists (`check_indexes.sql` is a read-only diagnostic) |
| `category_translations.sql` | English category names |
| `tournament_submissions.sql` | tournaments sent in by members, reviewed by admins |
| `news.sql`, `news_articles.sql` | daily poker news and full Georgian articles |
| `home_games.sql`, `home_games_history.sql` | private play-money poker tables, hand history |
| `counts.sql`, `last_activity.sql` | reply / post counters and "recent discussions" ordering (triggers) |
| `lock_roles.sql` | database-level role lock |
| `concierge.sql` | visitor concierge chat |
| `app_stats.sql` | installed-app (PWA) usage stats |
| `streams.sql`, `stream_approvers.sql` | streamer directory and the approve-streamers permission |
| `reply_to.sql` | replying to a specific comment |
| `rooms.sql` | *retired feature* — table `room_votes` kept, no longer used by the site |
| `security_hardening.sql` | Dec 2026 audit: RLS on `profiles`, private IP table, rate limits |
| `foundation.sql` | view counter function, moderator delete rights |

## Checking the live rules

```sql
SELECT t.tablename, t.rowsecurity AS rls_on, p.policyname, p.cmd, p.qual, p.with_check
FROM pg_tables t
LEFT JOIN pg_policies p ON p.tablename = t.tablename AND p.schemaname = t.schemaname
WHERE t.schemaname = 'public'
ORDER BY t.tablename, p.cmd;
```
