import { store } from '../../state/store.js';
import { t } from '../../i18n/index.js';
import { esc, showToast, formatError } from '../../utils/dom.js';
import { formatDate, toDatetimeLocalValue } from '../../utils/date.js';
import {
  createChallenge,
  deleteChallenge,
  joinChallenge,
  leaveChallenge,
} from '../../services/supabase/gamification.js';

export function renderChallengesView(slot, { onRefresh }) {
  const userId = store.user?.id;
  const isStaff = store.role === 'admin' || store.role === 'superadmin';

  slot.innerHTML = `
    <div class="spread">
      <div>
        <h1>${esc(t('nav.challenges'))}</h1>
        <small>Défis entre étudiants et Study Sprints officiels.</small>
      </div>
    </div>

    <div class="grid-main">
      <section class="card stack">
        <h2>Défis & Study Sprints</h2>
        ${
          store.challenges.length
            ? store.challenges
                .map((c) => {
                  const members = store.participants.filter((p) => p.challenge_id === c.id);
                  const joined = members.some((p) => p.user_id === userId);
                  const active = Date.parse(c.ends_at) > Date.now();
                  const canDelete = isStaff || (c.creator === userId && c.kind !== 'sprint');
                  return `
                <article class="task-item">
                  <div class="stack grow" style="gap:4px">
                    <div class="row">
                      <strong>${esc(c.title)}</strong>
                      <span class="pill ${c.kind === 'sprint' ? 'pill-warning' : ''}">${esc(c.kind)}</span>
                    </div>
                    <small>${members.length} participant(s) · fin le ${formatDate(c.ends_at, store.language)}</small>
                    <p style="font-size:0.85rem;color:var(--text-muted)">${esc(c.goal)}</p>
                  </div>
                  <div class="row">
                    ${
                      active
                        ? `<button type="button" class="btn btn-sm ${joined ? '' : 'btn-primary'}" data-ch-toggle="${c.id}" data-joined="${joined ? '1' : '0'}">
                            ${joined ? 'Quitter' : 'Participer'}
                          </button>`
                        : '<span class="pill pill-muted">Terminé</span>'
                    }
                    ${
                      canDelete
                        ? `<button type="button" class="btn btn-danger btn-sm btn-icon" data-ch-del="${c.id}" aria-label="Supprimer">✕</button>`
                        : ''
                    }
                  </div>
                </article>`;
                })
                .join('')
            : `<p class="muted">${esc(t('common.noData'))}</p>`
        }
      </section>

      <section class="card stack">
        <h2>Lancer un défi</h2>
        <form id="challenge-create-form" class="form-grid">
          <div class="field">
            <label for="ch-title">Titre</label>
            <input id="ch-title" class="input" name="title" required maxlength="150" placeholder="Ex: Semaine Zéro Retard">
          </div>
          <div class="field">
            <label for="ch-goal">Objectif</label>
            <textarea id="ch-goal" class="textarea" name="goal" required placeholder="Ex: 4h d'étude / jour pendant 7 jours"></textarea>
          </div>
          <div class="field">
            <label for="ch-kind">Type</label>
            <select id="ch-kind" class="select" name="kind">
              <option value="solo">Solo</option>
              <option value="duel">Duel</option>
              <option value="group" selected>Groupe</option>
              <option value="team">Équipe</option>
              <option value="cooperative">Coopératif</option>
              ${isStaff ? '<option value="sprint">Study Sprint (Officiel)</option>' : ''}
            </select>
          </div>
          <div class="field">
            <label for="ch-end">Date de fin</label>
            <input id="ch-end" class="input" name="ends_at" type="datetime-local" required value="${toDatetimeLocalValue(new Date(Date.now() + 7 * 86400000).toISOString())}">
          </div>
          <button type="submit" class="btn btn-primary">Lancer</button>
        </form>
      </section>
    </div>
  `;

  slot.querySelectorAll('[data-ch-toggle]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        if (btn.dataset.joined === '1') {
          await leaveChallenge(btn.dataset.chToggle, userId);
        } else {
          await joinChallenge(btn.dataset.chToggle);
        }
        await onRefresh();
      } catch (err) {
        showToast(formatError(err));
      }
    });
  });

  slot.querySelectorAll('[data-ch-del]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm(t('common.confirmDelete'))) return;
      try {
        await deleteChallenge(btn.dataset.chDel);
        await onRefresh();
      } catch (err) {
        showToast(formatError(err));
      }
    });
  });

  slot.querySelector('#challenge-create-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target));
    try {
      await createChallenge({
        title: fd.title.trim(),
        goal: fd.goal.trim(),
        kind: fd.kind,
        starts_at: new Date().toISOString(),
        ends_at: new Date(fd.ends_at).toISOString(),
      });
      await onRefresh();
    } catch (err) {
      showToast(formatError(err));
    }
  });
}
