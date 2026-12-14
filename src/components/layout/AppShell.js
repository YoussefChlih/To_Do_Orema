import { store, setState } from '../../state/store.js';
import { t, applyLanguageAndTheme } from '../../i18n/index.js';
import { esc, showToast, formatError } from '../../utils/dom.js';
import { signOutLocal } from '../../services/supabase/auth.js';
import { getLevelFromXp } from '../../utils/scoring.js';

const NAV_ITEMS = [
  { id: 'dashboard', icon: 'layout-dashboard', key: 'nav.dashboard' },
  { id: 'tasks', icon: 'list-checks', key: 'nav.tasks' },
  { id: 'kanban', icon: 'columns-3', key: 'nav.kanban' },
  { id: 'calendar', icon: 'calendar-days', key: 'nav.calendar' },
  { id: 'focus', icon: 'timer', key: 'nav.focus' },
  { id: 'analytics', icon: 'bar-chart-3', key: 'nav.analytics' },
  { id: 'study-rooms', icon: 'headphones', key: 'nav.studyRooms' },
  { id: 'community', icon: 'messages-square', key: 'nav.community' },
  { id: 'challenges', icon: 'target', key: 'nav.challenges' },
  { id: 'leaderboard', icon: 'trophy', key: 'nav.leaderboard' },
  { id: 'achievements', icon: 'award', key: 'nav.achievements' },
  { id: 'profile', icon: 'user', key: 'nav.profile' },
];

export function renderAppShell(root, { onNavigate, onQuickAdd, onSearch }) {
  const myProfile = store.profiles.find((p) => p.id === store.user?.id);
  const myRank = store.leaderboard.find((r) => r.member_id === store.user?.id);
  const myXp = Number(myRank?.xp || 0);
  const { level } = getLevelFromXp(myXp);
  const unreadCount = store.notifications.filter((n) => !n.is_read).length;

  const items = [...NAV_ITEMS];
  if (store.role === 'admin' || store.role === 'superadmin') {
    items.push({ id: 'admin', icon: 'shield', key: 'nav.admin' });
  }

  root.innerHTML = `
    <div class="app-shell">
      ${store.mobileSidebarOpen ? '<div class="sidebar-backdrop" id="sidebar-backdrop"></div>' : ''}
      <aside class="sidebar ${store.sidebarCollapsed ? 'collapsed' : ''} ${store.mobileSidebarOpen ? 'mobile-open' : ''}" aria-label="Navigation principale">
        <div class="sidebar-header">
          <div class="brand">
            <span class="brand-mark"><i data-lucide="book-open"></i></span>
            <span class="brand-text">${esc(t('appName'))}</span>
          </div>
          <button type="button" id="btn-collapse-sidebar" class="btn btn-ghost btn-icon" aria-label="Réduire le menu">
            <i data-lucide="panel-left"></i>
          </button>
        </div>

        <nav class="sidebar-nav">
          ${items
            .map(
              (item) => `
            <button type="button" class="nav-item ${store.page === item.id ? 'active' : ''}" data-nav="${item.id}">
              <i data-lucide="${item.icon}"></i>
              <span class="nav-label">${esc(t(item.key))}</span>
            </button>`
            )
            .join('')}
        </nav>

        <div class="stack" style="padding-top:10px;border-top:1px solid var(--border);gap:8px">
          <div class="row" style="padding:4px 8px">
            <span class="pill">Nv. ${level} · ${myXp} XP</span>
          </div>
          <button type="button" id="btn-logout" class="nav-item">
            <i data-lucide="log-out"></i>
            <span class="nav-label">${esc(t('logout'))}</span>
          </button>
        </div>
      </aside>

      <div class="main-area">
        <header class="topbar">
          <div class="row" style="flex:1;min-width:0">
            <button type="button" id="btn-mobile-menu" class="btn btn-ghost btn-icon" aria-label="Menu">
              <i data-lucide="menu"></i>
            </button>
            <div class="topbar-search">
              <i data-lucide="search"></i>
              <input id="global-search" type="search" value="${esc(store.searchQuery)}" placeholder="${esc(t('searchPlaceholder'))}" aria-label="${esc(t('searchPlaceholder'))}">
            </div>
          </div>

          <div class="topbar-actions">
            <button type="button" id="btn-quick-add" class="btn btn-primary btn-sm">
              <i data-lucide="plus"></i>
              <span class="hide-sm">${esc(t('quickAdd'))}</span>
            </button>
            <button type="button" id="btn-theme-toggle" class="btn btn-icon" aria-label="Changer de thème">
              <i data-lucide="${store.theme === 'dark' ? 'sun' : 'moon'}"></i>
            </button>
            <select id="topbar-lang" class="select" style="width:auto;padding:6px 10px" aria-label="Langue">
              <option value="fr" ${store.language === 'fr' ? 'selected' : ''}>FR</option>
              <option value="en" ${store.language === 'en' ? 'selected' : ''}>EN</option>
              <option value="ar" ${store.language === 'ar' ? 'selected' : ''}>AR</option>
            </select>
            <button type="button" class="btn btn-icon" data-nav="profile" aria-label="Notifications (${unreadCount})">
              <i data-lucide="bell"></i>
              ${unreadCount > 0 ? `<span class="pill pill-danger" style="padding:1px 6px;font-size:0.7rem">${unreadCount}</span>` : ''}
            </button>
            <button type="button" class="btn btn-sm" data-nav="profile">
              <i data-lucide="user"></i>
              <span>${esc(myProfile?.display_name || 'Étudiant')}</span>
            </button>
          </div>
        </header>

        <main id="page-slot" class="page-content"></main>
      </div>

      <button type="button" id="fab-quick-add" class="fab-add" aria-label="${esc(t('quickAdd'))}">
        <i data-lucide="plus"></i>
      </button>

      <nav class="mobile-nav" aria-label="Navigation mobile">
        <button type="button" class="${store.page === 'dashboard' ? 'active' : ''}" data-nav="dashboard">
          <i data-lucide="layout-dashboard"></i><span>Accueil</span>
        </button>
        <button type="button" class="${store.page === 'tasks' ? 'active' : ''}" data-nav="tasks">
          <i data-lucide="list-checks"></i><span>Tâches</span>
        </button>
        <button type="button" class="${store.page === 'focus' ? 'active' : ''}" data-nav="focus">
          <i data-lucide="timer"></i><span>Focus</span>
        </button>
        <button type="button" class="${store.page === 'community' ? 'active' : ''}" data-nav="community">
          <i data-lucide="messages-square"></i><span>Chat</span>
        </button>
        <button type="button" class="${store.page === 'leaderboard' ? 'active' : ''}" data-nav="leaderboard">
          <i data-lucide="trophy"></i><span>Top</span>
        </button>
      </nav>
    </div>
  `;

  root.querySelectorAll('[data-nav]').forEach((el) => {
    el.addEventListener('click', () => {
      setState({ mobileSidebarOpen: false });
      onNavigate(el.dataset.nav);
    });
  });

  root.querySelector('#btn-collapse-sidebar')?.addEventListener('click', () => {
    const next = !store.sidebarCollapsed;
    localStorage.setItem('orema_sidebar_collapsed', next ? '1' : '0');
    setState({ sidebarCollapsed: next });
    renderAppShell(root, { onNavigate, onQuickAdd, onSearch });
  });

  root.querySelector('#btn-mobile-menu')?.addEventListener('click', () => {
    setState({ mobileSidebarOpen: !store.mobileSidebarOpen });
    renderAppShell(root, { onNavigate, onQuickAdd, onSearch });
  });

  root.querySelector('#sidebar-backdrop')?.addEventListener('click', () => {
    setState({ mobileSidebarOpen: false });
    renderAppShell(root, { onNavigate, onQuickAdd, onSearch });
  });

  root.querySelector('#btn-quick-add')?.addEventListener('click', onQuickAdd);
  root.querySelector('#fab-quick-add')?.addEventListener('click', onQuickAdd);

  root.querySelector('#btn-theme-toggle')?.addEventListener('click', () => {
    const next = store.theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('orema_theme', next);
    setState({ theme: next });
    applyLanguageAndTheme(store.language, next, store.accent);
    onNavigate(store.page);
  });

  root.querySelector('#topbar-lang')?.addEventListener('change', (e) => {
    const lang = e.target.value;
    localStorage.setItem('orema_lang', lang);
    setState({ language: lang });
    applyLanguageAndTheme(lang, store.theme, store.accent);
    onNavigate(store.page);
  });

  root.querySelector('#global-search')?.addEventListener('input', (e) => {
    onSearch(e.target.value);
  });

  root.querySelector('#btn-logout')?.addEventListener('click', () => {
    signOutLocal().catch((e) => showToast(formatError(e)));
  });

  return root.querySelector('#page-slot');
}
