# Orema V2 — Open-Source Integrations & Evaluation

| Project | Repository | License | Decision | Integration Approach |
| --- | --- | --- | --- | --- |
| **FullCalendar** | `https://github.com/fullcalendar/fullcalendar` | MIT | **Integrated (npm)** | `@fullcalendar/core`, `daygrid`, `timegrid`, `list`, `interaction` (`^6.1.22`) for month/week/day/agenda scheduling, drag-and-drop, resize, and click-to-create. No paid Premium plugins used. |
| **SortableJS** | `https://github.com/SortableJS/Sortable` | MIT | **Integrated (npm)** | `sortablejs` (`^1.15.7`) for 4-column Kanban (`To Do`, `In Progress`, `Waiting`, `Completed`) with touch support, optimistic updates, rollback, and accessible keyboard controls. |
| **Chart.js** | `https://github.com/chartjs/Chart.js` | MIT | **Integrated (npm)** | `chart.js` (`^4.6.3`) for Analytics visualizations (daily/weekly/monthly study time, subject distribution, XP evolution, estimated vs actual, productive hours/days). |
| **Study-Tracker** | `https://github.com/FahimMahmudEkram/Study-Tracker` | MIT | **Adapted (Concepts & Timer)** | Timestamp-based Pomodoro/stopwatch engine (`startedAtMs`, `accumulatedSeconds`, pause/resume, refresh recovery) & contribution heatmap adapted to Supabase persistence instead of `localStorage`. |
| **Super Productivity** | `https://github.com/super-productivity/super-productivity` | MIT | **Analyzed (Concepts)** | Daily planning workflow, subtasks, time estimation vs actual tracking, recurring tasks, and end-of-day review patterns adapted cleanly to Orema's Supabase schema. |
| **DLCF Study Analyst** | `https://github.com/onyedikachi-david/dlcf-study-analyst` | Unspecified (No LICENSE) | **Conceptual Only (No Code Reused)** | Analyzed academic gamification, streaks, and achievement concepts; implemented independently in Orema's server-authoritative PostgreSQL/Supabase layer. |
| **SyncSpace** | `https://github.com/WillPads/SyncSpace` | Unspecified (Private / No LICENSE) | **Conceptual Only (No Code Reused)** | Analyzed collaborative Pomodoro room concepts; implemented independently using Supabase Realtime, Presence, Broadcast, and PostgreSQL timestamps. |
| **Vitest** | `https://github.com/vitest-dev/vitest` | MIT | **Integrated (devDependency)** | Automated unit & business-logic testing (competitive score normalization, date/timezone helpers, i18n, task state). |
