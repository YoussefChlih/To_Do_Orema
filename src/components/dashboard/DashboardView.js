import { store } from '../../state/store.js';
import { t } from '../../i18n/index.js';
import { esc } from '../../utils/dom.js';
import { formatDate, isDueToday, isOverdue, toCommunityDayKey } from '../../utils/date.js';
import { getLevelFromXp, TASK_XP } from '../../utils/scoring.js';

function computeStreak(tasks, sessions) {
  const activeDays = new Set();
  for (const task of tasks) {
    if (task.completed_at) activeDays.add(toCommunityDayKey(task.completed_at));
  }
  for (const s of sessions) {
    if (s.finished_at) activeDays.add(toCommunityDayKey(s.finished_at));
  }
  let streak = 0;
  const cursor = new Date();
  for (let i = 0; i < 90; i++) {
    const key = toCommunityDayKey(cursor);
    if (activeDays.has(key)) {
      streak++;
    } else if (i > 0) {
      break;
    }
    cursor.setDate(cursor.getDate() - 1);
  }
  return { streak, activeDays };
}

function buildHeatmapCells(tasks, sessions) {
  const counts = new Map();
  for (const task of tasks) {
    if (task.completed_at) {
      const k = toCommunityDayKey(task.completed_at);
      counts.set(k, (counts.get(k) || 0) + 1);
    }
  }
  for (const s of sessions) {
    if (s.finished_at) {
      const k = toCommunityDayKey(s.finished_at);
      counts.set(k, (counts.get(k) || 0) + 1);
    }
  }
  const cells = [];
  const today = new Date();
  for (let i = 97; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = toCommunityDayKey(d);
    const c = counts.get(key) || 0;
    const level = c === 0 ? 0 : c === 1 ? 1 : c <= 3 ? 2 : c <= 5 ? 3 : 4;
    cells.push(`<div class="heatmap-cell" data-level="${level}" title="${esc(key)}: ${c}"></div>`);
  }
  return cells.join('');
}

export function renderDashboardView(slot, { onNavigate, onQuickAdd, onToggleTaskDone }) {
  const userId = store.user?.id;
  const myProfile = store.profiles.find((p) => p.id === userId);
  const myTasks = store.tasks.filter((tk) => tk.owner_id === userId);
  const todayTasks = myTasks.filter((tk) => isDueToday(tk) || tk.priority === 'high').slice(0, 6);
  const upcomingTasks = myTasks
    .filter((tk) => tk.status !== 'done' && !isOverdue(tk))
    .slice(0, 5);
  const doneCount = myTasks.filter((tk) => tk.status === 'done').length;

  const weekAgo = Date.now() - 7 * 86400000;
  const weekMinutes = store.focusSessions
    .filter((s) => s.finished_at && Date.parse(s.started_at) >= weekAgo)
    .reduce((acc, s) => acc + Math.max(0, Math.round((Date.parse(s.finished_at) - Date.parse(s.started_at)) / 60000)), 0);

  const myRank = store.leaderboard.find((r) => r.member_id === userId);
  const myXp = Number(myRank?.xp || 0);
  const { level, progress } = getLevelFromXp(myXp);
  const { streak } = computeStreak(myTasks, store.focusSessions);

  slot.innerHTML = `
    <div class="spread">
      <div>
        <h1>${esc(t('dashboard.welcome'))}, ${esc(myProfile?.display_name || 'Étudiant')}</h1>
        <small>${esc(new Date().toLocaleDateString(store.language === 'ar' ? 'ar-MA' : store.language === 'en' ? 'en-GB' : 'fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }))}</small>
      </div>
      <div class="row">
        <button type="button" class="btn btn-sm" data-dash-nav="focus"><i data-lucide="timer"></i> Focus 25 min</button>
        <button type="button" class="btn btn-primary btn-sm" id="dash-quick-add"><i data-lucide="plus"></i> ${esc(t('quickAdd'))}</button>
      </div>
    </div>

    <section class="grid-4">
      <div class="card kpi-card">
        <small>${esc(t('dashboard.dailyProgress'))}</small>
        <div class="kpi-value tabular">${doneCount} / ${myTasks.length}</div>
        <progress value="${doneCount}" max="${myTasks.length || 1}" style="width:100%"></progress>
      </div>
      <div class="card kpi-card">
        <small>${esc(t('dashboard.studyTime'))}</small>
        <div class="kpi-value tabular">${Math.floor(weekMinutes / 60)}h ${weekMinutes % 60}m</div>
        <small class="muted">${store.focusSessions.filter((s) => s.finished_at).length} sessions</small>
      </div>
      <div class="card kpi-card">
        <small>${esc(t('dashboard.streak'))}</small>
        <div class="kpi-value tabular">${streak} j</div>
        <small class="muted">${esc(t('nav.leaderboard'))}: #${myRank?.ranking || '—'}</small>
      </div>
      <div class="card kpi-card">
        <small>${esc(t('dashboard.xpTotal'))} · ${esc(t('dashboard.level'))} ${level}</small>
        <div class="kpi-value tabular">${myXp} XP</div>
        <progress value="${Math.round(progress * 100)}" max="100" style="width:100%"></progress>
      </div>
    </section>

    <section class="grid-main">
      <div class="card stack">
        <div class="card-header">
          <h2>${esc(t('dashboard.todayPriorities'))}</h2>
          <button type="button" class="btn btn-ghost btn-sm" data-dash-nav="tasks">${esc(t('nav.tasks'))}</button>
        </div>
        ${
          todayTasks.length
            ? todayTasks
                .map(
                  (tk) => `
              <div class="task-item ${tk.status === 'done' ? 'done' : ''}">
                <div class="row grow">
                  <input type="checkbox" ${tk.status === 'done' ? 'checked' : ''} data-toggle-task="${tk.id}" aria-label="${esc(tk.title)}">
                  <div class="grow">
                    <div><strong>${esc(tk.title)}</strong></div>
                    <small>${esc(tk.subject)} · ${formatDate(tk.due_at, store.language)} ${isOverdue(tk) ? '· <span style="color:var(--danger)">En retard</span>' : ''}</small>
                  </div>
                </div>
                <span class="pill">${TASK_XP[tk.difficulty] || 15} XP</span>
              </div>`
                )
                .join('')
            : `<p class="muted">${esc(t('dashboard.emptyTasks'))}</p>`
        }
      </div>

      <div class="stack">
        <div class="card stack">
          <div class="card-header">
            <h2>${esc(t('dashboard.upcomingDeadlines'))}</h2>
            <button type="button" class="btn btn-ghost btn-sm" data-dash-nav="calendar">${esc(t('nav.calendar'))}</button>
          </div>
          ${
            upcomingTasks.length
              ? upcomingTasks
                  .map(
                    (tk) => `
                <div class="spread" style="padding:6px 0;border-bottom:1px solid var(--border)">
                  <div class="grow">
                    <div style="font-weight:500">${esc(tk.title)}</div>
                    <small>${esc(tk.subject)}</small>
                  </div>
                  <span class="pill pill-muted">${formatDate(tk.due_at, store.language)}</span>
                </div>`
                  )
                  .join('')
              : `<p class="muted">${esc(t('common.noData'))}</p>`
          }
        </div>

        <div class="card stack">
          <h2>${esc(t('dashboard.heatmap'))}</h2>
          <div class="heatmap-grid">${buildHeatmapCells(myTasks, store.focusSessions)}</div>
        </div>
      </div>
    </section>
  `;

  slot.querySelector('#dash-quick-add')?.addEventListener('click', onQuickAdd);
  slot.querySelectorAll('[data-dash-nav]').forEach((el) => {
    el.addEventListener('click', () => onNavigate(el.dataset.dashNav));
  });
  slot.querySelectorAll('[data-toggle-task]').forEach((cb) => {
    cb.addEventListener('change', () => onToggleTaskDone(cb.dataset.toggleTask, cb.checked));
  });
}
