# pokerforum.ge

The Georgian poker community: a bilingual (ქართული / English) forum with live-tournament rankings,
daily poker news, a streamer directory, an AI hand analyzer, an odds calculator and private
play-money poker tables for friends. Installable as an app (PWA).

**Live:** https://pokerforum.ge

## Stack

| Layer | Choice |
|---|---|
| App | Next.js 14 (App Router), React 18, TypeScript (strict) |
| Styling | Tailwind CSS, dark mode |
| Data & auth | Supabase — PostgreSQL with Row Level Security, Auth, Storage, Realtime |
| AI | OpenRouter (hand analysis, news, concierge chat) |
| Hosting | Vercel (+ daily cron), Cloudflare in front |

## Features

- **Forum** — categories, topics, replies with quoting, images, YouTube embeds, private messages, moderation
- **Rankings** — Georgia's all-time live tournament earnings (TOP 25, from The Hendon Mob)
- **News** — daily poker news with full Georgian articles, generated and curated by cron + admins
- **Streams** — members register Twitch / YouTube channels; approved channels show live status
- **Home games** — private play-money tables with a server-authoritative poker engine and hand replays
- **Tools** — hand-history analyzer (AI), odds calculator, tournament calendar
- **Concierge** — multilingual chat for visitors coming to tournaments in Tbilisi and Batumi
- **Admin** — moderation, roles, security log, app statistics; sensitive tools are owner-only

## Project layout

```
src/
  app/            routes (pages + API route handlers under app/api)
  components/     UI components
  contexts/       app-wide state (language, theme, presence)
  lib/            server & shared logic
    poker/        game engine, hand evaluator (unit-tested)
    __tests__/    unit tests for shared helpers
  data/           static data (rankings, tournaments)
supabase/         database migrations and the security model — see supabase/README.md
public/           icons, PWA manifest, service worker
```

## Design system

- **Tokens** — colours are CSS variables in `src/app/globals.css` (cool ink neutrals + one green
  accent), exposed to Tailwind as the `gray-*` / `brand-*` scales in `tailwind.config.js`. Light and
  dark themes share the scale; dark re-tunes only the steps needed to keep text at WCAG AA contrast.
- **Theme** — follows the device setting until the visitor picks one; a pre-paint script in
  `layout.tsx` prevents a light flash on dark devices.
- **Type** — Noto Sans Georgian (variable), self-hosted from npm via `next/font/local`; Latin and
  Georgian are separate files so each page only downloads the script it shows.
- **Icons** — [Lucide](https://lucide.dev), 1.75 stroke; no emoji in interface chrome.

## Getting started

Requires Node 22 (`.nvmrc`).

```bash
npm ci
cp .env.example .env.local   # fill in the values
npm run dev                  # http://localhost:3000
```

### Environment variables

| Variable | Where | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | client + server | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | client + server | public key (all access governed by RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | server only | privileged access for API routes |
| `OWNER_EMAIL` | server only | the site owner's account (owner-only tools) |
| `OPENROUTER_API_KEY` | server only | AI features |
| `NEWS_MODEL`, `CONCIERGE_MODEL`, `ANALYZER_MODEL` | server only | optional first-choice model; falls back to the list in `src/lib/ai.ts` |
| `CRON_SECRET` | server only | authenticates the Vercel cron |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | server only | team notifications for concierge chats |

## Scripts

| Command | |
|---|---|
| `npm run dev` | development server |
| `npm run build` | production build |
| `npm run lint` | ESLint (`next/core-web-vitals`) |
| `npm run typecheck` | TypeScript, no emit |
| `npm test` | unit tests (poker engine, shared helpers) — Node's built-in test runner |

Every pull request runs lint, type check, tests and a production build in GitHub Actions
(`.github/workflows/ci.yml`). Vercel deploys a preview for each branch and production from `main`.

## Security

- All tables use Row Level Security; privileged operations go through API routes that verify the
  caller's session server-side (`src/lib/adminAuth.ts`, `src/lib/ownerAuth.ts`).
- Roles are locked by a database trigger, not just by the UI.
- Public endpoints that cost money or can be abused are rate-limited (`src/lib/rateLimit.ts`).
- Visitor IPs are resolved behind Cloudflare without trusting forged headers (`src/lib/clientIp.ts`).

Found a vulnerability? Please report it privately to the site team instead of opening a public issue.
