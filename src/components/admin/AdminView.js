import { store } from '../../state/store.js';
import { t } from '../../i18n/index.js';
import { esc, showToast, formatError } from '../../utils/dom.js';
import { fetchAllRoles, updateUserRole } from '../../services/supabase/admin.js';

export async function renderAdminView(slot, { onRefresh }) {
  if (store.role === 'member') {
    slot.innerHTML = `<div class="card"><p>Accès réservé aux administrateurs.</p></div>`;
    return;
  }

  const rolesList = store.role === 'superadmin' ? await fetchAllRoles() : [];
  const roleMap = new Map(rolesList.map((r) => [r.user_id, r.role]));

  slot.innerHTML = `
    <div class="spread">
      <div>
        <h1>${esc(t('nav.admin'))}</h1>
        <small>Gestion des membres, rôles et supervision de la communauté (protégée par RLS PostgreSQL).</small>
      </div>
    </div>

    <section class="grid-3">
      <div class="card kpi-card">
        <small>Membres inscrits</small>
        <div class="kpi-value tabular">${store.profiles.length}</div>
      </div>
      <div class="card kpi-card">
        <small>Défis / Sprints</small>
        <div class="kpi-value tabular">${store.challenges.length}</div>
      </div>
      <div class="card kpi-card">
        <small>Tâches partagées</small>
        <div class="kpi-value tabular">${store.tasks.filter((tk) => tk.shared).length}</div>
      </div>
    </section>

    <section class="card stack">
      <h2>Membres (${store.profiles.length})</h2>
      ${store.profiles
        .map((p) => {
          const currentRole = roleMap.get(p.id) || (p.id === store.user.id ? store.role : '—');
          const canChange = store.role === 'superadmin' && p.id !== store.user.id;
          return `
            <div class="spread" style="padding:8px 0;border-bottom:1px solid var(--border)">
              <div>
                <strong>${esc(p.display_name)}</strong>
                ${p.username ? `<small> @${esc(p.username)}</small>` : ''}
              </div>
              ${
                canChange
                  ? `<select class="select" style="width:auto;padding:4px 8px" data-role-user="${p.id}">
                      ${['member', 'admin', 'superadmin']
                        .map((r) => `<option value="${r}" ${currentRole === r ? 'selected' : ''}>${r}</option>`)
                        .join('')}
                    </select>`
                  : `<span class="pill pill-muted">${esc(currentRole)}</span>`
              }
            </div>`;
        })
        .join('')}
    </section>
  `;

  slot.querySelectorAll('[data-role-user]').forEach((sel) => {
    sel.addEventListener('change', async () => {
      try {
        await updateUserRole(sel.dataset.roleUser, sel.value);
        showToast('Rôle mis à jour.');
        await onRefresh();
      } catch (err) {
        showToast(formatError(err));
        await onRefresh();
      }
    });
  });
}
