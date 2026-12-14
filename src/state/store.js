const listeners = new Set();

export const store = {
  user: null,
  role: 'member',
  page: 'dashboard',
  taskView: 'list', // list | kanban | calendar | today | upcoming | completed | overdue
  roomSlug: 'general',
  dmUserId: null,
  leaderboardPeriod: 'week',
  searchQuery: '',
  language: localStorage.getItem('orema_lang') || 'fr',
  theme: localStorage.getItem('orema_theme') || 'light',
  accent: localStorage.getItem('orema_accent') || '',
  sidebarCollapsed: localStorage.getItem('orema_sidebar_collapsed') === '1',
  mobileSidebarOpen: false,

  // Domain data
  profiles: [],
  preferences: null,
  tasks: [],
  subjects: [],
  exams: [],
  focusSessions: [],
  dailyReviews: [],
  channels: [],
  messages: [],
  challenges: [],
  participants: [],
  studyRooms: [],
  notifications: [],
  leaderboard: [],
  xpEvents: [],
  auditLogs: [],
  loading: false,
  googleEnabled: false,
};

export function setState(patch) {
  Object.assign(store, patch);
  for (const fn of listeners) {
    fn(store);
  }
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
