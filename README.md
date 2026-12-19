<p align="center">
  <img src="public/logo-orema-rabat.webp" width="148" alt="Orema Rabat logo">
</p>

<h1 align="center">Orema</h1>

<p align="center">
  A mobile-first Arabic app for daily worship, focused study, and personal progress.<br>
  Built for the Rabat branch of the Student Renewal Organization.
</p>

<p align="center">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/License-MIT-16734a"></a>
  <img alt="Node.js 24" src="https://img.shields.io/badge/Node.js-24-245545">
  <img alt="Vite 8" src="https://img.shields.io/badge/Vite-8-6752b8">
  <img alt="Supabase" src="https://img.shields.io/badge/Backend-Supabase-16734a">
</p>

<p align="center">
  <a href="https://to-do-orema.vercel.app/">Open Orema</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#database-setup">Database</a> ·
  <a href="#testing">Testing</a> ·
  <a href="#deployment">Deployment</a>
</p>

## Inside Orema

Members sign in and land on today's checklist. From there, they can read their Quran portion, start a study session, or review their progress. The interface is entirely in Arabic, with right-to-left layouts and two visual themes.

| Daily checklist | Warsh reader | Personal progress |
| :---: | :---: | :---: |
| <img src="docs/screenshots/daily.png" width="235" alt="Daily tasks and evening recap in the green theme"> | <img src="docs/screenshots/warsh.png" width="235" alt="Arabic Quran passage with numbered verses in the Warsh reader"> | <img src="docs/screenshots/profile.png" width="235" alt="Pink profile showing XP, badges and a weekly activity chart"> |

*Mobile previews use sample accounts and activity.*

### Daily routine

- **Tasks and rewards.** Each completed task earns 10 points. Unchecking it removes those points. Every 150 cumulative task points unlocks a new level.
- **Quran and adhkar.** Log a passage such as `47:9-21` or read the next eighth of a hizb. Morning and evening adhkar include repetition counters.
- **Focused study.** Set a Pomodoro timer, take short or long breaks, and see who is currently studying. Focus time is tracked separately from leaderboard points.
- **Personal progress.** Review streaks, earned badges, study sessions, and weekly trends in Chart.js. Use the profile to send feedback and read staff replies.

### When does the day reset?

**The checklist and daily ranking start a new day at 01:00 in `Africa/Casablanca`.** Previous scores and activity remain in the history. For example, completing a task at 00:30 still counts toward the previous day.

Reminders follow the **device's local time**. A member travelling outside Morocco may see reminders on a different schedule from the ranking reset.

| Local time | What appears |
| --- | --- |
| 06:00–08:59 | Morning adhkar prompt if unfinished |
| 18:00–23:59 | Evening adhkar prompt if unfinished |
| From 19:00 | Daily recap with progress and rewards |
| 19:00–23:59 | Daily member check-in popup if no feedback has been sent |
| 23:00–23:59 | Closing prayer and a separate Quran prompt if reading is incomplete |

The first Pomodoro visit each local day opens a study prayer. The closing prayer appears once while the app is visible during the 23:00 hour. Both use per-account browser storage. The prayers are inspired by [Twinkl’s study prayers](https://www.twinkl.ae/blog/studying-prayers-ar).

### Roles and privacy

| Role | Access |
| --- | --- |
| Member | Complete assigned tasks, view today's named ranking, review personal statistics, and see their own feedback threads. |
| Admin | Manage daily tasks, review ranking history and member statistics, and reply to feedback. |
| Superadmin | Manage admins, review platform activity and feedback authors, and stay hidden from public rankings and study-room presence. |

Feedback is private between the sender and authorized staff. The superadmin can identify the sender and permanently delete a thread, including all comments and replies. Migration `015_feedback_delete.sql` enforces this permission. Feedback lives in `orema_private.feedback`. Keep this schema out of the exposed API schemas.

## Quick start

Use **Node.js 24**, npm, and a configured Supabase project. If you only want to run the interface tests, skip the credentials and follow [Testing](#testing) after installing dependencies.

### 1. Install dependencies

```sh
git clone --branch feature/orema-daily https://github.com/YoussefChlih/To_Do_Orema.git
cd To_Do_Orema
npm ci
```

### 2. Configure the environment

Create `.env` next to `package.json`. Replace the first two values with the URL and publishable key from the same Supabase project.

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_REPLACE_ME
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.1-flash-lite
```

The two `NEXT_PUBLIC_` values are included in the browser build. Use only a publishable key there. Keep `GEMINI_API_KEY` on the server and leave it empty to run without generated reflections. The Quran reader and reading log work independently of Gemini.

### 3. Start the app

```sh
npm run dev
```

Open [localhost on port 4174](http://127.0.0.1:4174/) or use the URL printed in the terminal if that port is occupied. The [development server](server.mjs) serves Vite and the daily API together. Restart it after changing `.env`.

## Database setup

> **The public checkout excludes SQL migrations.** Use an existing Orema database or request the private migration bundle from the maintainer before provisioning a new Supabase project.

<details>
<summary><strong>Provision a new project or upgrade an existing one</strong></summary>

1. Place the private SQL files in `supabase/migrations/`. Keep them out of Git.
2. On an empty project, run `001_orema.sql` once. Never rerun it on an existing database.
3. Create and confirm the owner account and verify that its profile exists. Check that the owner email configured in the private scripts matches this account before applying `002_daily.sql`.
4. Apply the remaining migrations in numeric order through `015_feedback_delete.sql`. For an existing project, check its migration history first and apply only pending files.
5. Keep `orema_private` outside the schemas exposed by the Supabase Data API. The app uses database functions to access protected records.
6. Configure the Supabase Auth site URL and allowed redirects for your local and deployed origins. Enable Google sign-in if you plan to offer it alongside email and password.

Apply `014_focus_feedback.sql` before deploying this version. It adds the personal inbox and daily feedback check, and keeps focus sessions visible until their deadline even if a browser suspends the tab.

</details>

## How reading works

| Content | Source and behavior |
| --- | --- |
| Quran | The [Warsh dataset](public/data/warsh-v3/) contains 480 eighths across 60 hizb files. The reader loads the selected hizb with its matching Warsh font and advances the saved position on completion. |
| Adhkar | [Local Arabic JSON](public/data/adhkar.json) supplies the text and repetition counts without a third-party request. |
| Reflections | The [daily API](api/daily.js) maps Warsh passages to corresponding Hafs references and retrieves Al-Sa’di commentary from Quran.com. Gemini uses that source to generate practical lessons and reflection questions. |
| Daily hadith | Members using the same theme share a daily selection from Al-Nawawi's collection. The two themes receive different selections. |

Reading progress can be saved even when reflections are unavailable. Generated lessons are separate from the Quran text and the original commentary.

## Testing

| Command | Coverage | Requirements |
| --- | --- | --- |
| `npm run test:unit` | Application logic with Vitest | Installed dependencies |
| `npm run test:ui` | Mobile and desktop navigation with Playwright | Google Chrome and the test build below |
| `npm test` | Base row-level security policies in PGlite | Private base migration |
| `npm run test:daily` | Daily rollover, roles, and privacy in PGlite | Private migration bundle |

### Run the UI suite without live credentials

Use a fresh PowerShell terminal in the project directory. The test harness serves the production build and intercepts backend requests. The placeholder values below are for this test session only.

```powershell
$env:NEXT_PUBLIC_SUPABASE_URL = "https://orema.invalid"
$env:NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_ci_placeholder"
npm run build
$env:TEST_DIST = "1"
$env:TZ = "Africa/Casablanca"
npm run test:ui
```

Close that terminal before starting a real development session. The [CI workflow](.github/workflows/ci.yml) runs syntax checks, unit tests, a build, and browser tests. The [security workflow](.github/workflows/security.yml) checks for tracked environment and SQL files and audits dependencies.

## Deployment

1. Import the GitHub repository into Vercel and select the branch you intend to deploy.
2. Choose Vite, use `npm ci` for installation and `npm run build` for the build, and set the output directory to `dist`.
3. Add the environment values from [Quick start](#quick-start) in Vercel for each target environment. Redeploy after changing them.
4. If you switch Supabase projects, update both the HTTPS and WebSocket origins in the `connect-src` policy in [vercel.json](vercel.json). Update the Supabase Auth redirect allowlist as well.
5. Deploy the repository with its `api/` directory. Serving `dist/` alone leaves the daily hadith and reflection endpoint unavailable.

After deployment, sign in with a test account, complete a task, refresh, and verify that the saved state returns. Open the reader and check that the daily API responds for the signed-in account.

## License and attribution

Orema's application code is available under the [MIT License](LICENSE). The Quran text, fonts, illustrations, and other third-party materials have separate terms. Review the [third-party notices](THIRD_PARTY_NOTICES.md) and [Warsh license](public/Warsh-LICENSE.txt) before redistributing them.
