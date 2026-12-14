import { store } from '../../state/store.js';
import { t } from '../../i18n/index.js';
import { esc } from '../../utils/dom.js';
import { toCommunityDayKey } from '../../utils/date.js';

export function renderAchievementsView(slot) {
  const userId = store.user?.id;
  const myTasks = store.tasks.filter((tk) => tk.owner_id === userId);
  const doneTasks = myTasks.filter((tk) => tk.status === 'done');
  const finishedSessions = store.focusSessions.filter((s) => s.finished_at);
  const totalFocusMins = finishedSessions.reduce(
    (acc, s) => acc + Math.max(0, Math.round((Date.parse(s.finished_at) - Date.parse(s.started_at)) / 60000)),
    0
  );
  const activeDays = new Set([
    ...doneTasks.filter((tk) => tk.completed_at).map((tk) => toCommunityDayKey(tk.completed_at)),
    ...finishedSessions.map((s) => toCommunityDayKey(s.finished_at)),
  ]).size;
  const myChallenges = store.participants.filter((p) => p.user_id === userId).length;
  const myRank = store.leaderboard.find((r) => r.member_id === userId)?.ranking || 999;

  const badges = [
    { id: 'first-step', title: 'First Step', desc: 'Terminer sa première tâche', unlocked: doneTasks.length >= 1 },
    { id: 'early-bird', title: 'Early Bird', desc: 'Terminer une tâche avant l’échéance', unlocked: doneTasks.some((tk) => tk.completed_at && Date.parse(tk.completed_at) <= Date.parse(tk.due_at)) },
    { id: 'consistent', title: 'Consistent', desc: 'Être actif sur au moins 7 jours', unlocked: activeDays >= 7 },
    { id: 'deep-worker', title: 'Deep Worker', desc: 'Cumuler 120 minutes de Focus', unlocked: totalFocusMins >= 120 },
    { id: 'academic-warrior', title: 'Academic Warrior', desc: 'Terminer 10 tâches académiques', unlocked: doneTasks.length >= 10 },
    { id: 'marathon', title: 'Marathon', desc: 'Cumuler 600 minutes de Focus', unlocked: totalFocusMins >= 600 },
    { id: 'champion', title: 'Champion', desc: 'Atteindre le Top 3 du classement', unlocked: myRank <= 3 },
    { id: 'team-player', title: 'Team Player', desc: 'Participer à un défi ou partager une tâche', unlocked: myChallenges >= 1 || myTasks.some((tk) => tk.shared) },
    { id: 'perfect-day', title: 'Perfect Day', desc: 'Compléter 3 tâches dans la même journée', unlocked: doneTasks.length >= 3 },
    { id: 'exam-warrior', title: 'Exam Warrior', desc: 'Terminer un objectif majeur (50 XP)', unlocked: doneTasks.some((tk) => tk.difficulty === 'major') },
  ];

  const unlockedCount = badges.filter((b) => b.unlocked).length;

  slot.innerHTML = `
    <div class="spread">
      <div>
        <h1>${esc(t('nav.achievements'))}</h1>
        <small>${unlockedCount} / ${badges.length} succès débloqués</small>
      </div>
    </div>

    <div class="grid-3">
      ${badges
        .map(
          (b) => `
        <article class="card stack" style="opacity:${b.unlocked ? '1' : '0.6'}">
          <div class="spread">
            <strong>${esc(b.title)}</strong>
            <span class="pill ${b.unlocked ? 'pill-success' : 'pill-muted'}">${b.unlocked ? 'Débloqué' : 'Verrouillé'}</span>
          </div>
          <small>${esc(b.desc)}</small>
        </article>`
        )
        .join('')}
    </div>
  `;
}
