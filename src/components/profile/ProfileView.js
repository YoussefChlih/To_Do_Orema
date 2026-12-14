import { store, setState } from '../../state/store.js';
import { t, applyLanguageAndTheme } from '../../i18n/index.js';
import { esc, showToast, formatError } from '../../utils/dom.js';
import { formatDateTime } from '../../utils/date.js';
import { updateProfile, updatePreferences } from '../../services/supabase/admin.js';
import { markNotificationRead } from '../../services/supabase/community.js';

export function renderProfileView(slot, { onRefresh }) {
  const userId = store.user?.id;
  const profile = store.profiles.find((p) => p.id === userId);
  const prefs = store.preferences || {};

  slot.innerHTML = `
    <div class="spread">
      <div>
        <h1>${esc(t('nav.profile'))}</h1>
        <small>Rôle actuel : <strong>${esc(store.role)}</strong></small>
      </div>
    </div>

    <div class="grid-main">
      <section class="card stack">
        <h2>Informations personnelles</h2>
        <form id="profile-form" class="form-grid">
          <div class="grid-2">
            <div class="field">
              <label for="pr-name">Nom affiché</label>
              <input id="pr-name" class="input" name="display_name" required maxlength="60" value="${esc(profile?.display_name || '')}">
            </div>
            <div class="field">
              <label for="pr-user">Nom d’utilisateur</label>
              <input id="pr-user" class="input" name="username" pattern="[a-z0-9_]{3,30}" placeholder="ex: zorolog_ma" value="${esc(profile?.username || '')}">
            </div>
          </div>
          <div class="field">
            <label for="pr-bio">Biographie académique</label>
            <textarea id="pr-bio" class="textarea" name="bio" maxlength="500">${esc(profile?.bio || '')}</textarea>
          </div>
          <button type="submit" class="btn btn-primary btn-sm">${esc(t('common.save'))}</button>
        </form>

        <hr style="border:none;border-top:1px solid var(--border);margin:8px 0">

        <h2>Préférences d’interface</h2>
        <form id="prefs-form" class="form-grid">
          <div class="grid-3">
            <div class="field">
              <label for="pf-lang">Langue</label>
              <select id="pf-lang" class="select" name="language">
                <option value="fr" ${(prefs.language || store.language) === 'fr' ? 'selected' : ''}>Français</option>
                <option value="en" ${(prefs.language || store.language) === 'en' ? 'selected' : ''}>English</option>
                <option value="ar" ${(prefs.language || store.language) === 'ar' ? 'selected' : ''}>العربية (RTL)</option>
              </select>
            </div>
            <div class="field">
              <label for="pf-theme">Thème</label>
              <select id="pf-theme" class="select" name="theme">
                <option value="light" ${(prefs.theme || store.theme) === 'light' ? 'selected' : ''}>Clair</option>
                <option value="dark" ${(prefs.theme || store.theme) === 'dark' ? 'selected' : ''}>Sombre</option>
                <option value="system" ${prefs.theme === 'system' ? 'selected' : ''}>Système</option>
              </select>
            </div>
            <div class="field">
              <label for="pf-accent">Couleur d’accent</label>
              <input id="pf-accent" class="input" name="accent" type="color" value="${esc(prefs.accent || '#5B5BD6')}" style="height:38px;padding:4px">
            </div>
          </div>
          <div class="field">
            <label for="pf-goal">Objectif personnel</label>
            <input id="pf-goal" class="input" name="goal" value="${esc(prefs.goal || '')}" placeholder="Ex: Valider mon semestre avec mention">
          </div>
          <label class="row" style="font-size:0.875rem">
            <input type="checkbox" name="notifications" ${prefs.notifications !== false ? 'checked' : ''}>
            Activer les notifications internes
          </label>
          <button type="submit" class="btn btn-primary btn-sm">${esc(t('common.save'))}</button>
        </form>
      </section>

      <section class="card stack">
        <h2>Notifications (${store.notifications.length})</h2>
        ${
          store.notifications.length
            ? store.notifications
                .map(
                  (n) => `
              <div class="spread" style="padding:10px;border-radius:10px;border:1px solid var(--border);opacity:${n.is_read ? '0.65' : '1'}">
                <div class="grow">
                  <div>${esc(n.body)}</div>
                  <small>${formatDateTime(n.created_at, store.language)}</small>
                </div>
                ${
                  !n.is_read
                    ? `<button type="button" class="btn btn-sm" data-read-note="${n.id}">Lu</button>`
                    : '<span class="pill pill-muted">Lu</span>'
                }
              </div>`
                )
                .join('')
            : `<p class="muted">Aucune notification.</p>`
        }
      </section>
    </div>
  `;

  slot.querySelector('#profile-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    try {
      await updateProfile(userId, {
        display_name: fd.display_name.trim(),
        username: fd.username?.trim() || null,
        bio: fd.bio?.trim() || null,
      });
      showToast('Profil mis à jour.');
      await onRefresh();
    } catch (err) {
      showToast(formatError(err));
    }
  });

  slot.querySelector('#prefs-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    const patch = {
      language: fd.language,
      theme: fd.theme,
      accent: fd.accent,
      goal: fd.goal?.trim() || null,
      notifications: Boolean(fd.notifications),
    };
    try {
      await updatePreferences(userId, patch);
      localStorage.setItem('orema_lang', patch.language);
      localStorage.setItem('orema_theme', patch.theme);
      localStorage.setItem('orema_accent', patch.accent);
      setState({ language: patch.language, theme: patch.theme, accent: patch.accent });
      applyLanguageAndTheme(patch.language, patch.theme, patch.accent);
      showToast('Préférences enregistrées.');
      await onRefresh();
    } catch (err) {
      showToast(formatError(err));
    }
  });

  slot.querySelectorAll('[data-read-note]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await markNotificationRead(btn.dataset.readNote);
        await onRefresh();
      } catch (err) {
        showToast(formatError(err));
      }
    });
  });
}
