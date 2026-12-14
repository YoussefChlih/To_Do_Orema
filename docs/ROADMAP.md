# Orema V2 — Implementation Roadmap

## Phase 0 — Audit & Open-Source Evaluation
- Verify dev environment, tools, and installed agent skills.
- Audit existing repository, `001_orema.sql` schema, RLS tests, CI/CD, and Vercel config.
- Inspect reference OSS repos (`super-productivity`, `Study-Tracker`, `dlcf-study-analyst`, `SyncSpace`, `FullCalendar`, `SortableJS`, `Chart.js`) for license, architecture, and reusable patterns.

## Phase 1 — Modular Architecture & Design System
- Split monolithic `app.js` and `style.css` into `src/` modules and `src/styles/` tokens.
- Implement Light & Dark themes with custom accent color support and accessible focus states.
- Add `favicon.svg` and SPA fallback routing.

## Phase 2 — UI/UX Shell & Authentication
- Desktop collapsible sidebar, topbar (global search, quick-add, notification bell, profile menu).
- Mobile bottom navigation + floating quick-add + responsive drawers (360px–1920px).
- Complete Auth flows: signup, login, forgot/reset password, email confirmation feedback, onboarding.

## Phase 3 — Task Management & Academic Organization
- Full task editor: title, description, subject, chapter, priority, difficulty, estimated duration, start/due dates, reminders, subtasks, recurrence, visibility.
- Views: Today, Upcoming, List, Completed, Overdue, Shared.
- Academic hierarchy: Subjects, Chapters, Exam countdowns, Mastery states.

## Phase 4 — Calendar & Kanban
- **FullCalendar** (`@fullcalendar/core`, `daygrid`, `timegrid`, `list`, `interaction`): month/week/day/agenda views, drag-and-drop scheduling, resize, click-to-create/edit.
- **SortableJS**: 4-column Kanban (`To Do`, `In Progress`, `Waiting`, `Completed`) with optimistic updates, rollback on error, keyboard accessibility, and server-side XP trigger.

## Phase 5 — Focus, Daily Review & Analytics
- **Pomodoro v2**: 25/5, 50/10, custom durations, free stopwatch, short/long breaks, pause/resume, skip break, task/subject linking, refresh recovery via authoritative timestamps.
- **Daily Review**: UI wired to `daily_reviews` table.
- **Chart.js**: Daily/weekly/monthly study time, task completion rate, subject distribution, XP evolution, estimated vs actual time, productive hours/weekdays, contribution heatmap.

## Phase 6 — Gamification, Streaks & Leagues
- Auditable XP ledger (tasks, focus sessions, streaks, challenges), daily competitive cap (300 XP).
- Normalized competitive score (Goal 30%, Focus 25%, Consistency 20%, Difficulty 15%, Deadlines 10%).
- Achievements, streaks (with 1 configurable rest day/week), and Leagues (Bronze → Champion).

## Phase 7 — Community & Synchronized Study Rooms
- Realtime channels (`announcements`, `general`, `goals`, `help`, `wins`), DMs, replies, emoji reactions, message edit/delete, unread indicators, typing/online presence.
- **Study Rooms**: public/private rooms, invite codes, shared synchronized Pomodoro via Supabase Presence + Broadcast + PostgreSQL timestamps, room chat.

## Phase 8 — Challenges & Study Sprints
- Solo, duel, group, team, cooperative challenges + Admin official Study Sprints with collective/individual goals and dedicated leaderboards.

## Phase 9 — Administration
- Role-protected Admin & Super Admin panel: user/role management, moderation/reports, Study Sprint creation, scoring rules, audit logs.

## Phase 10 — Internationalization (FR / EN / AR)
- Full translation dictionaries (`fr` default, `en`, `ar` with `dir="rtl"`), localized dates/numbers (`Africa/Casablanca`).

## Phase 11 — Final Validation & Pull Request
- Vitest unit tests, PGlite RLS tests, Playwright E2E/responsive/theme/i18n tests, `npm audit`, `npm run build`, documentation, and PR.
