# Orema V2 — Initial Repository Audit

**Date:** 2026-12-14  
**Base Branch:** `origin/feature/orema-supabase` (`0ec847f`)  
**Working Branch:** `feature/orema-v2-open-source-integration`

---

## 1. Repository & Infrastructure Overview

- **Frontend Stack:** Vite `8.4.3`, Vanilla ES Modules (`app.js`, 161 lines), single CSS file (`style.css`), `lucide` `1.91.0`, `index.html`.
- **Backend & Database:** Supabase (`@supabase/supabase-js` `2.120.0`), PostgreSQL with RLS, Auth (PKCE + email/password + conditional Google OAuth), Realtime (`messages`, `notifications`), RPC `orema_leaderboard(period_name)`.
- **Testing & Tooling:** `@electric-sql/pglite` `0.6.3` for isolated RLS tests (`supabase/tests/rls.mjs`), `playwright-core` `1.66.0` (installed in dependencies, no browser tests yet).
- **CI/CD & Hosting:**
  - `.github/workflows/ci.yml`: Node 24, `npm ci`, `node --check` on `app.js`, `server.mjs`, `supabase/tests/rls.mjs`, and `vite build` with dummy Supabase env vars.
  - `.github/workflows/security.yml`: Rejects tracked `.sql` and `.env*` files, runs `npm audit --audit-level=high`.
  - `vercel.json`: Vite build (`dist/`), security headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`).

---

## 2. Baseline Verification Results

| Check | Command | Result | Notes |
| --- | --- | --- | --- |
| Dependencies | `npm ci` | **PASS** | 28 packages added, 0 vulnerabilities |
| RLS Database Tests | `npm test` (`node supabase/tests/rls.mjs`) | **PASS** | All assertions passed in PGlite |
| Production Build | `npm run build` | **PASS** | Built in 879ms (`dist/` + `dist/LICENSE.txt`) |
| Local Dev Server | `npm run dev` (`http://127.0.0.1:4174/`) | **PASS** | Serves app & proxies `/auth/v1/*` and `/rest/v1/*` |
| Browser Smoke Test | `playwright-core` + Chrome headless | **PASS (minor 404)** | Renders Auth screen; 1 missing `favicon.ico` 404 |

---

## 3. Database Schema Audit (`supabase/migrations/001_orema.sql`)

Existing tables and functions verified locally:
- `public.profiles` (`id`, `display_name`, `username`, `bio`, `avatar_url`, `created_at`)
- `public.user_roles` (`user_id`, `role` enum `member | admin | superadmin`)
- `public.preferences` (`user_id`, `language` `fr|en|ar`, `theme` `system|dark|light`, `accent`, `goal`, `notifications`)
- `public.tasks` (`id`, `owner_id`, `created_by`, `title`, `subject`, `chapter`, `description`, `subtasks` jsonb, `starts_at`, `due_at`, `reminder_at`, `estimated_minutes`, `priority`, `difficulty`, `recurrence`, `shared`, `status` `todo|doing|waiting|done`, `created_at`, `completed_at`)
- `public.xp_events` (ledger for task completion rewards `5|15|30|50` and late penalties `0|5`)
- `public.orema_leaderboard(period_name)` (300 XP/day cap in `Africa/Casablanca` for `day|week|month|year`, uncapped for `all`)
- `public.channels` (`announcements`, `general`, `goals`, `help`, `wins`) & `public.messages` (channel + direct messages)
- `public.challenges` (`solo|duel|group|team|cooperative|sprint`) & `public.participants`
- `public.focus_sessions` (single open session enforced via partial unique index `one_open_session`)
- `public.daily_reviews` (`user_id`, `day`, `successes`, `obstacles`, `next_goal`)
- `public.notifications` (`id`, `user_id`, `body`, `created_at`, `is_read`)

**Note:** Many columns (`username`, `avatar_url`, `preferences.*`, `tasks.chapter`, `tasks.subtasks`, `tasks.starts_at`, `tasks.reminder_at`, `tasks.estimated_minutes`, `tasks.recurrence`, `daily_reviews`) already exist in `001_orema.sql` but are not yet exposed in the frontend UI.

---

## 4. Technical Debt, Broken/Missing Functionality

### Technical Debt
1. **Monolithic Frontend (`app.js`):** Single 161-line file handles auth, routing, state, API calls, DOM rendering via `root.innerHTML`, and event delegation. Full re-render on every navigation/mutation destroys local UI state and focus.
2. **Global CSS (`style.css`):** Minified 4-line stylesheet with hardcoded colors, no design tokens, no dark mode, no RTL support, and no loading skeletons.
3. **Missing Favicon & Meta:** `favicon.ico` 404 in browser console; no SPA fallback rewrite in `vercel.json`.
4. **No Unit / E2E Test Suite:** Only `supabase/tests/rls.mjs` exists; no Vitest unit tests or Playwright E2E tests.
5. **Dev Realtime Limitation:** `app.js` disables Realtime channel subscription in `import.meta.env.DEV` and falls back to 5s polling.

### Missing Features (vs. Orema V2 Scope)
- **Auth:** Forgot password / password reset UI, onboarding flow.
- **Dashboard:** Personalized KPIs, today's priorities, exam countdown, streak, weekly performance chart, contribution heatmap, quick actions.
- **Tasks & Academic Organization:** Subjects/chapters management, subtasks editor, recurrence, time estimation/tracking, Today/Upcoming/Completed/Overdue views, drag-and-drop Kanban (`SortableJS`), interactive Calendar (`FullCalendar`).
- **Focus & Analytics:** Configurable Pomodoro (25/5, 50/10, custom, stopwatch, breaks, pause/resume), daily review UI, `Chart.js` analytics & contribution heatmap.
- **Gamification & Leagues:** Server-authoritative XP for focus/streaks/daily goals/challenges, normalized competitive score, leagues, achievements.
- **Community & Study Rooms:** Synchronized study rooms (Presence + Broadcast + authoritative timestamps), DMs UI, reactions, replies, unread indicators, typing indicators, moderation/reports.
- **Administration & i18n:** Admin panel (roles, sprints, moderation, audit logs), FR/EN/AR (RTL) translations.
