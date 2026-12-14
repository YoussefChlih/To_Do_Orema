import { createIcons, icons } from 'lucide';
import { store, setState } from './state/store.js';
import { applyLanguageAndTheme } from './i18n/index.js';
import { qs, showToast, formatError } from './utils/dom.js';
import { db } from './services/supabase/client.js';
import { checkGoogleProvider } from './services/supabase/auth.js';
import { fetchTasks, updateTaskStatus } from './services/supabase/tasks.js';
import { fetchFocusSessions, fetchDailyReviews } from './services/supabase/focus.js';
import { fetchChannels, fetchNotifications } from './services/supabase/community.js';
import { fetchLeaderboard, fetchXpEvents, fetchChallenges, fetchParticipants } from './services/supabase/gamification.js';
import { fetchStudyRooms } from './services/supabase/study-rooms.js';
import { fetchProfiles, fetchMyRole, fetchPreferences } from './services/supabase/admin.js';

import { renderAuthView } from './components/auth/AuthView.js';
import { renderAppShell } from './components/layout/AppShell.js';
import { renderDashboardView } from './components/dashboard/DashboardView.js';
import { renderTasksView } from './components/tasks/TasksView.js';
import { openTaskModal } from './components/tasks/TaskEditorModal.js';
import { renderKanbanView, destroyKanban } from './components/kanban/KanbanView.js';
import { renderCalendarView, destroyCalendar } from './components/calendar/CalendarView.js';
import { renderFocusView, stopFocusTick } from './components/focus/FocusView.js';
import { renderAnalyticsView, destroyAnalyticsCharts } from './components/analytics/AnalyticsView.js';
import { renderLeaderboardView } from './components/leaderboard/LeaderboardView.js';
import { renderAchievementsView } from './components/achievements/AchievementsView.js';
import { renderCommunityView, detachCommunityRealtime } from './components/community/CommunityView.js';
import { renderStudyRoomsView, leaveStudyRoom } from './components/study-rooms/StudyRoomsView.js';
import { renderChallengesView } from './components/challenges/ChallengesView.js';
import { renderProfileView } from './components/profile/ProfileView.js';
import { renderAdminView } from './components/admin/AdminView.js';

const root = qs('#app-root');
let renderSeq = 0;

function hydrateIcons() {
  createIcons({ icons });
}

function cleanupActiveViews() {
  destroyKanban();
  destroyCalendar();
  stopFocusTick();
  destroyAnalyticsCharts();
  detachCommunityRealtime(db);
  leaveStudyRoom(db);
}

async function loadAppData() {
  const userId = store.user.id;
  const [
    profiles,
    roleRow,
    preferences,
    tasks,
    focusSessions,
    dailyReviews,
    channels,
    notifications,
    leaderboard,
    xpEvents,
    challenges,
    participants,
    studyRooms,
  ] = await Promise.all([
    fetchProfiles(),
    fetchMyRole(userId),
    fetchPreferences(userId).catch(() => null),
    fetchTasks(),
    fetchFocusSessions(),
    fetchDailyReviews().catch(() => []),
    fetchChannels(),
    fetchNotifications(),
    fetchLeaderboard(store.leaderboardPeriod),
    fetchXpEvents().catch(() => []),
    fetchChallenges(),
    fetchParticipants(),
    fetchStudyRooms(),
  ]);

  if (preferences) {
    applyLanguageAndTheme(preferences.language, preferences.theme, preferences.accent);
    setState({
      language: preferences.language || store.language,
      theme: preferences.theme || store.theme,
      accent: preferences.accent || '',
    });
  }

  setState({
    profiles,
    role: roleRow?.role || 'member',
    preferences,
    tasks,
    focusSessions,
    dailyReviews,
    channels,
    notifications,
    leaderboard,
    xpEvents,
    challenges,
    participants,
    studyRooms,
  });
}

async function renderCurrentPage(slot) {
  cleanupActiveViews();
  const refresh = async () => {
    await loadAppData();
    await render();
  };

  switch (store.page) {
    case 'dashboard':
      renderDashboardView(slot, {
        onNavigate: navigate,
        onQuickAdd: () => openTaskModal({ onSaved: refresh }),
        onToggleTaskDone: async (id, checked) => {
          try {
            await updateTaskStatus(id, checked ? 'done' : 'todo');
            await refresh();
          } catch (err) {
            showToast(formatError(err));
          }
        },
      });
      break;
    case 'tasks':
      renderTasksView(slot, { onRefresh: refresh });
      break;
    case 'kanban':
      renderKanbanView(slot, { onRefresh: refresh });
      break;
    case 'calendar':
      renderCalendarView(slot, { onRefresh: refresh });
      break;
    case 'focus':
      renderFocusView(slot, { onRefresh: refresh });
      break;
    case 'analytics':
      renderAnalyticsView(slot);
      break;
    case 'study-rooms':
      renderStudyRoomsView(slot, { db });
      break;
    case 'community':
      await renderCommunityView(slot, { db });
      break;
    case 'challenges':
      renderChallengesView(slot, { onRefresh: refresh });
      break;
    case 'leaderboard':
      renderLeaderboardView(slot, { onRefresh: refresh });
      break;
    case 'achievements':
      renderAchievementsView(slot);
      break;
    case 'profile':
      renderProfileView(slot, { onRefresh: refresh });
      break;
    case 'admin':
      await renderAdminView(slot, { onRefresh: refresh });
      break;
    default:
      setState({ page: 'dashboard' });
      renderDashboardView(slot, {
        onNavigate: navigate,
        onQuickAdd: () => openTaskModal({ onSaved: refresh }),
        onToggleTaskDone: async () => {},
      });
  }
  hydrateIcons();
}

function navigate(page) {
  setState({ page });
  const slot = qs('#page-slot');
  if (slot && store.user) {
    // Re-render shell to update active nav & render current page
    const newSlot = renderAppShell(root, {
      onNavigate: navigate,
      onQuickAdd: () => openTaskModal({ onSaved: async () => { await loadAppData(); await render(); } }),
      onSearch: (q) => {
        setState({ searchQuery: q, page: 'tasks' });
        renderCurrentPage(qs('#page-slot'));
      },
    });
    renderCurrentPage(newSlot).catch((e) => showToast(formatError(e)));
  } else {
    render().catch((e) => showToast(formatError(e)));
  }
}

async function render() {
  const seq = ++renderSeq;
  if (!store.user) {
    cleanupActiveViews();
    renderAuthView(root);
    hydrateIcons();
    return;
  }

  await loadAppData();
  if (seq !== renderSeq) return;

  const slot = renderAppShell(root, {
    onNavigate: navigate,
    onQuickAdd: () => openTaskModal({ onSaved: async () => { await loadAppData(); await render(); } }),
    onSearch: (q) => {
      setState({ searchQuery: q, page: 'tasks' });
      renderCurrentPage(qs('#page-slot'));
    },
  });

  await renderCurrentPage(slot);
}

// Initial bootstrap
applyLanguageAndTheme(store.language, store.theme, store.accent);

checkGoogleProvider().then((enabled) => {
  setState({ googleEnabled: enabled });
  const google = root.querySelector('#btn-google-auth');
  if (google) google.hidden = !enabled || !root.querySelector('#auth-pass');
});

db.auth.onAuthStateChange((event, session) => {
  if (event !== 'INITIAL_SESSION' && store.user?.id === session?.user?.id) return;
  setState({ user: session?.user || null, page: 'dashboard' });
  setTimeout(() => {
    render().catch((err) => {
      root.innerHTML = `<div class="page-content"><div class="card"><h2>Chargement impossible</h2><p class="muted">${formatError(err)}</p></div></div>`;
      showToast(formatError(err));
    });
  }, 0);
});
