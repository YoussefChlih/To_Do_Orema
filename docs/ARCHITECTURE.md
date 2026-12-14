# Orema V2 — Target Architecture

## 1. Architectural Decision: Modular Vanilla ES Modules + Vite + Supabase

Orema V1 is built on Vite 8 + Vanilla ES Modules + `@supabase/supabase-js` + `lucide`. After evaluating a full rewrite to React/TypeScript versus a modular ES-module architecture:

- **Chosen approach:** Incremental modularization into `src/` using **Vanilla ES Modules**, **Vite**, **CSS Custom Properties (Design Tokens)**, and official framework-agnostic libraries (**FullCalendar**, **SortableJS**, **Chart.js**, **Lucide**).
- **Rationale:**
  - Zero big-bang rewrite risk; preserves existing Vite proxy, Vercel config, and Supabase PKCE auth flow.
  - FullCalendar, SortableJS, and Chart.js all provide first-class vanilla JS APIs with minimal bundle overhead.
  - Clean separation of concerns (`services/`, `features/`, `components/`, `state/`, `i18n/`, `utils/`) enables unit testing with **Vitest** and E2E testing with **Playwright**.

---

## 2. Directory Structure

```text
src/
  main.js                  # App bootstrap, auth listener, router initialization
  config/
    env.js                 # Public Supabase config & constants
  services/
    supabase/
      client.js            # Singleton Supabase client (dev proxy / prod direct)
      auth.js              # Signup, login, OAuth, password reset, session
      tasks.js             # Task CRUD, subtasks, recurrence, status/order updates
      focus.js             # Focus sessions, authoritative timestamps
      gamification.js      # XP ledger, leaderboard, streaks, achievements, leagues
      community.js         # Channels, messages, DMs, reactions, Realtime
      study-rooms.js       # Study rooms, Presence, Broadcast timer sync
      challenges.js        # Challenges, Study Sprints, participants
      notifications.js     # Internal notifications & Realtime subscription
      admin.js             # Role management, moderation, scoring rules, audit logs
  state/
    store.js               # Lightweight reactive pub/sub store (avoids full innerHTML resets)
  components/
    common/                # Modal, Toast, Skeleton, EmptyState, Badge, ConfirmDialog
    layout/                # AppShell (desktop sidebar + topbar, mobile bottom nav + drawer)
    dashboard/             # KPI cards, priority list, streak, heatmap, quick actions
    tasks/                 # TaskEditor modal, TaskList, SubtaskList, SubjectManager
    calendar/              # FullCalendar wrapper (month/week/day/list + drag/resize)
    kanban/                # SortableJS 4-column board with optimistic updates & rollback
    focus/                 # Configurable Pomodoro timer, breaks, stopwatch, daily review
    leaderboard/           # Period/group/league leaderboards & competitive score breakdown
    community/             # Channels, DMs, reactions, replies, typing/presence indicators
    study-rooms/           # Synchronized rooms with shared timer & participant presence
    analytics/             # Chart.js visualizations & academic contribution heatmap
    achievements/          # Badge gallery & unlock progress
    admin/                 # Role management, Study Sprints, reports, audit logs
  i18n/
    index.js               # Translator, date/number formatters (Africa/Casablanca)
    fr.js                  # French (default)
    en.js                  # English
    ar.js                  # Arabic (RTL dir="rtl" support)
  styles/
    tokens.css             # Light/Dark semantic color tokens, typography, spacing
    base.css               # Reset, accessibility focus rings, RTL helpers
    layout.css             # App shell, sidebar, topbar, mobile bottom nav
    components.css         # Cards, forms, modals, badges, skeletons, calendar/kanban
  utils/
    dom.js                 # Safe HTML escaping, DOM helpers
    scoring.js             # Competitive score normalization & validation helpers
    date.js                # Africa/Casablanca timezone & deadline helpers
  tests/
    unit/                  # Vitest unit tests (scoring, date, i18n, task helpers)
    e2e/                   # Playwright browser tests (auth, responsive, themes, RTL)
```

---

## 3. Security & Backend Principles

- **Supabase Only:** All persistent data, auth, Realtime, Presence, Broadcast, and Storage remain in Supabase.
- **Server-Authoritative Gamification:** XP awards, penalties, daily caps (300 XP/day competitive), streaks, achievements, and role checks are enforced in PostgreSQL via triggers, RLS, and `SECURITY DEFINER` functions.
- **No Secret Exposure:** Only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are exposed to the client.
- **SQL Migrations:** Incremental migrations are stored locally in `supabase/migrations/` (gitignored) for manual review/execution by the project owner, and tested in PGlite via `supabase/tests/rls.mjs`.
