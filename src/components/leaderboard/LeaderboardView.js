import { store, setState } from '../../state/store.js';
import { t } from '../../i18n/index.js';
import { esc } from '../../utils/dom.js';
import { computeCompetitiveScore, getLeagueForScore, LEAGUES } from '../../utils/scoring.js';
import { toCommunityDayKey } from '../../utils/date.js';

export function renderLeaderboardView(slot, { onRefresh }) {
  const userId = store.user?.id;
  const period = store.leaderboardPeriod || 'week';

  // Compute personal normalized competitive score from real data
  const myTasks = store.tasks.filter((tk) => tk.owner_id === userId);
  const completedTasks = myTasks.filter((tk) => tk.status === 'done');
  const onTimeTasks = completedTasks.filter(
    (tk) => !tk.completed_at || Date.parse(tk.completed_at) <= Date.parse(tk.due_at)
  ).length;
  const diffWeights = { easy: 5, medium: 15, hard: 30, major: 50 };
  const weightedDifficultyPoints = completedTasks.reduce(
    (acc, tk) => acc + (diffWeights[tk.difficulty] || 15),
    0
  );
  const weekAgo = Date.now() - 7 * 86400000;
  const focusMinutes = store.focusSessions
    .filter((s) => s.finished_at && Date.parse(s.started_at) >= weekAgo)
    .reduce((acc, s) => acc + Math.max(0, Math.round((Date.parse(s.finished_at) - Date.parse(s.started_at)) / 60000)), 0);
  const activeDays = new Set([
    ...completedTasks.filter((tk) => tk.completed_at).map((tk) => toCommunityDayKey(tk.completed_at)),
    ...store.focusSessions.filter((s) => s.finished_at).map((s) => toCommunityDayKey(s.finished_at)),
  ]).size;

  const compScore = computeCompetitiveScore({
    completedTasks: completedTasks.length,
    plannedTasks: myTasks.length,
    focusMinutes,
    activeDays: Math.min(7, activeDays),
    weightedDifficultyPoints,
    onTimeTasks,
  });
  const myLeague = getLeagueForScore(compScore);

  slot.innerHTML = `
    <div class="spread">
      <div>
        <h1>${esc(t('nav.leaderboard'))}</h1>
        <small>Plafond compétitif : 300 XP / jour (fuseau Africa/Casablanca). Le classement général reste illimité.</small>
      </div>
      <select id="lb-period" class="select" style="width:auto" aria-label="Période">
        <option value="day" ${period === 'day' ? 'selected' : ''}>Aujourd’hui</option>
        <option value="week" ${period === 'week' ? 'selected' : ''}>Cette semaine</option>
        <option value="month" ${period === 'month' ? 'selected' : ''}>Ce mois</option>
        <option value="year" ${period === 'year' ? 'selected' : ''}>Cette année</option>
        <option value="all" ${period === 'all' ? 'selected' : ''}>Depuis le début</option>
      </select>
    </div>

    <div class="grid-main">
      <section class="card stack">
        <h2>Classement par XP (${esc(period)})</h2>
        ${
          store.leaderboard.length
            ? store.leaderboard
                .map(
                  (r) => `
              <div class="spread" style="padding:10px 12px;border-radius:10px;border:1px solid var(--border);background:${r.member_id === userId ? 'var(--primary-soft)' : 'var(--surface)'}">
                <div class="row">
                  <strong class="tabular">#${r.ranking}</strong>
                  <span>${esc(r.display_name)}${r.member_id === userId ? ' · <strong>toi</strong>' : ''}</span>
                </div>
                <span class="pill tabular">${r.xp} XP</span>
              </div>`
                )
                .join('')
            : `<p class="muted">${esc(t('common.noData'))}</p>`
        }
      </section>

      <section class="card stack">
        <h2>Mon Score Compétitif & Ligue</h2>
        <div class="spread">
          <div class="kpi-value tabular">${compScore} / 100</div>
          <span class="pill">${esc(myLeague.name)}</span>
        </div>
        <small class="muted">Pondération : Objectifs 30% · Focus 25% · Régularité 20% · Difficulté 15% · Délais 10%</small>
        <div class="stack" style="gap:6px;margin-top:8px">
          ${LEAGUES.map(
            (lg) => `
            <div class="spread" style="font-size:0.82rem;padding:4px 0;border-bottom:1px solid var(--border)">
              <span>${esc(lg.name)}</span>
              <span class="muted">${lg.minScore}+ pts</span>
            </div>`
          ).join('')}
        </div>
      </section>
    </div>
  `;

  slot.querySelector('#lb-period')?.addEventListener('change', async (e) => {
    setState({ leaderboardPeriod: e.target.value });
    await onRefresh();
  });
}
