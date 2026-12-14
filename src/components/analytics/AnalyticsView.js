import Chart from 'chart.js/auto';
import { store } from '../../state/store.js';
import { t } from '../../i18n/index.js';
import { esc } from '../../utils/dom.js';
import { toCommunityDayKey } from '../../utils/date.js';

let charts = [];

export function destroyAnalyticsCharts() {
  for (const c of charts) {
    try {
      c.destroy();
    } catch {}
  }
  charts = [];
}

export function renderAnalyticsView(slot) {
  destroyAnalyticsCharts();
  const userId = store.user?.id;
  const myTasks = store.tasks.filter((tk) => tk.owner_id === userId);
  const finishedSessions = store.focusSessions.filter((s) => s.finished_at);

  const totalMinutes = finishedSessions.reduce(
    (acc, s) => acc + Math.max(1, Math.round((Date.parse(s.finished_at) - Date.parse(s.started_at)) / 60000)),
    0
  );
  const doneTasks = myTasks.filter((tk) => tk.status === 'done').length;
  const completionRate = myTasks.length ? Math.round((doneTasks / myTasks.length) * 100) : 0;

  slot.innerHTML = `
    <div class="spread">
      <div>
        <h1>${esc(t('nav.analytics'))}</h1>
        <small>Statistiques calculées à partir de tes données Supabase réelles.</small>
      </div>
    </div>

    <section class="grid-3">
      <div class="card kpi-card">
        <small>Temps d’étude total</small>
        <div class="kpi-value tabular">${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60}m</div>
      </div>
      <div class="card kpi-card">
        <small>Taux de complétion</small>
        <div class="kpi-value tabular">${completionRate}%</div>
      </div>
      <div class="card kpi-card">
        <small>Sessions terminées</small>
        <div class="kpi-value tabular">${finishedSessions.length}</div>
      </div>
    </section>

    <section class="grid-2">
      <div class="card stack">
        <h2>Temps d’étude (14 derniers jours)</h2>
        ${finishedSessions.length ? '<canvas id="chart-daily-study" height="220"></canvas>' : `<p class="muted">${esc(t('common.noData'))}</p>`}
      </div>
      <div class="card stack">
        <h2>Répartition par matière</h2>
        ${myTasks.length || finishedSessions.length ? '<canvas id="chart-subjects" height="220"></canvas>' : `<p class="muted">${esc(t('common.noData'))}</p>`}
      </div>
      <div class="card stack">
        <h2>Évolution des XP</h2>
        ${store.xpEvents.length ? '<canvas id="chart-xp" height="220"></canvas>' : `<p class="muted">${esc(t('common.noData'))}</p>`}
      </div>
      <div class="card stack">
        <h2>Jours les plus productifs</h2>
        ${finishedSessions.length || doneTasks ? '<canvas id="chart-weekdays" height="220"></canvas>' : `<p class="muted">${esc(t('common.noData'))}</p>`}
      </div>
    </section>
  `;

  // 1. Daily study minutes (14 days)
  const dailyCanvas = slot.querySelector('#chart-daily-study');
  if (dailyCanvas) {
    const labels = [];
    const values = [];
    const map = new Map();
    for (const s of finishedSessions) {
      const k = toCommunityDayKey(s.started_at);
      const mins = Math.max(1, Math.round((Date.parse(s.finished_at) - Date.parse(s.started_at)) / 60000));
      map.set(k, (map.get(k) || 0) + mins);
    }
    const now = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const k = toCommunityDayKey(d);
      labels.push(k.slice(5));
      values.push(map.get(k) || 0);
    }
    charts.push(
      new Chart(dailyCanvas, {
        type: 'bar',
        data: {
          labels,
          datasets: [{ label: 'Minutes', data: values, backgroundColor: '#5B5BD6', borderRadius: 6 }],
        },
        options: { responsive: true, plugins: { legend: { display: false } } },
      })
    );
  }

  // 2. Subject distribution
  const subjCanvas = slot.querySelector('#chart-subjects');
  if (subjCanvas) {
    const subjMap = new Map();
    for (const tk of myTasks) {
      subjMap.set(tk.subject, (subjMap.get(tk.subject) || 0) + 1);
    }
    for (const s of finishedSessions) {
      subjMap.set(s.subject, (subjMap.get(s.subject) || 0) + 1);
    }
    charts.push(
      new Chart(subjCanvas, {
        type: 'doughnut',
        data: {
          labels: [...subjMap.keys()],
          datasets: [
            {
              data: [...subjMap.values()],
              backgroundColor: ['#5B5BD6', '#16A34A', '#D97706', '#DB2777', '#0D9488', '#7C3AED'],
            },
          ],
        },
        options: { responsive: true },
      })
    );
  }

  // 3. XP evolution
  const xpCanvas = slot.querySelector('#chart-xp');
  if (xpCanvas && store.xpEvents.length) {
    const ordered = [...store.xpEvents].reverse();
    let cumulative = 0;
    const labels = [];
    const values = [];
    for (const ev of ordered) {
      cumulative += Number(ev.points || 0) - Number(ev.penalty || 0);
      labels.push(toCommunityDayKey(ev.earned_at).slice(5));
      values.push(cumulative);
    }
    charts.push(
      new Chart(xpCanvas, {
        type: 'line',
        data: {
          labels,
          datasets: [
            {
              label: 'XP Cumulés',
              data: values,
              borderColor: '#16A34A',
              backgroundColor: 'rgba(22, 163, 74, 0.12)',
              fill: true,
              tension: 0.25,
            },
          ],
        },
        options: { responsive: true },
      })
    );
  }

  // 4. Productive weekdays
  const wkCanvas = slot.querySelector('#chart-weekdays');
  if (wkCanvas) {
    const dayNames = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
    const counts = [0, 0, 0, 0, 0, 0, 0];
    for (const s of finishedSessions) {
      counts[new Date(s.started_at).getDay()] += Math.max(
        1,
        Math.round((Date.parse(s.finished_at) - Date.parse(s.started_at)) / 60000)
      );
    }
    for (const tk of myTasks) {
      if (tk.completed_at) counts[new Date(tk.completed_at).getDay()] += 15;
    }
    charts.push(
      new Chart(wkCanvas, {
        type: 'bar',
        data: {
          labels: dayNames,
          datasets: [{ label: 'Score d’activité', data: counts, backgroundColor: '#D97706', borderRadius: 6 }],
        },
        options: { responsive: true, plugins: { legend: { display: false } } },
      })
    );
  }
}
