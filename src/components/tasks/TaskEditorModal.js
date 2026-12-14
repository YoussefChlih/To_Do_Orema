import { bindSchedule } from './schedule.js';
import { store } from '../../state/store.js';
import { t } from '../../i18n/index.js';
import { esc, showToast, formatError } from '../../utils/dom.js';
import { toDatetimeLocalValue } from '../../utils/date.js';
import { createTask, updateTask } from '../../services/supabase/tasks.js';

export function openTaskModal({ task = null, defaultDueAt = null, onSaved } = {}) {
  const existing = document.querySelector('#task-modal-backdrop');
  if (existing) existing.remove();

  const labels = {
    fr: { daily: 'Chaque jour', weekly: 'Chaque semaine', monthly: 'Chaque mois', none: 'Aucune', reset: 'Recalculer la fin et le rappel' },
    en: { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly', none: 'None', reset: 'Recalculate deadline and reminder' },
    ar: { daily: 'يومياً', weekly: 'أسبوعياً', monthly: 'شهرياً', none: 'بدون', reset: 'إعادة حساب النهاية والتذكير' },
  }[store.language] || {};
  const isEdit = Boolean(task);
  const subtasks = Array.isArray(task?.subtasks) ? task.subtasks : [];
  const defaultDue = task?.due_at
    ? toDatetimeLocalValue(task.due_at)
    : defaultDueAt
      ? toDatetimeLocalValue(defaultDueAt)
      : toDatetimeLocalValue(new Date(Date.now() + 3600 * 1000).toISOString());

  const backdrop = document.createElement('div');
  backdrop.id = 'task-modal-backdrop';
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="task-modal-title">
      <div class="card-header">
        <h2 id="task-modal-title">${esc(isEdit ? t('common.edit') : t('quickAdd'))}</h2>
        <button type="button" id="close-task-modal" class="btn btn-ghost btn-icon" aria-label="Fermer">✕</button>
      </div>
      <datalist id="known-subjects">
        ${[...new Set(store.tasks.filter(item => item.owner_id === store.user?.id).map(item => item.subject))].map(subject => `<option value="${esc(subject)}"></option>`).join('')}
      </datalist>
      <form id="task-modal-form" class="form-grid">
        <div class="field">
          <label for="tk-title">Titre</label>
          <input id="tk-title" class="input" name="title" required maxlength="150" value="${esc(task?.title || '')}" placeholder="Ex: Réviser le chapitre 3">
        </div>
        <div class="grid-2">
          <div class="field">
            <label for="tk-subject">Matière / Module</label>
            <input list="known-subjects" id="tk-subject" class="input" name="subject" required maxlength="80" value="${esc(task?.subject || '')}" placeholder="Ex: Algorithmique">
          </div>
          <div class="field">
            <label for="tk-chapter">Chapitre</label>
            <input id="tk-chapter" class="input" name="chapter" maxlength="80" value="${esc(task?.chapter || '')}" placeholder="Optionnel">
          </div>
        </div>
        <div class="grid-2">
          <div class="field">
            <label for="tk-est">Durée estimée (min)</label>
            <input id="tk-est" class="input" name="estimated_minutes" type="number" min="1" max="1440" value="${esc(task?.estimated_minutes || '')}" placeholder="45">
          </div>
          <div class="field">
            <label for="tk-rec">Récurrence</label>
            <select id="tk-rec" class="select" name="recurrence">
              <option value="">${esc(labels.none)}</option>
              ${['daily', 'weekly', 'monthly']
                .map((r) => `<option value="${r}" ${task?.recurrence === r ? 'selected' : ''}>${esc(labels[r])}</option>`)
                .join('')}
            </select>
          </div>
        </div>
        <div class="row duration-options">
          ${[25,45,60,90].map(n => `<button type="button" class="btn btn-sm" data-minutes="${n}">${n} min</button>`).join('')}
        </div>
        <div class="grid-2">
          <div class="field">
            <label for="tk-start">Début</label>
            <input id="tk-start" class="input" name="starts_at" type="datetime-local" value="${task?.starts_at ? toDatetimeLocalValue(task.starts_at) : ''}">
          </div>
          <div class="field">
            <label for="tk-due">Échéance</label>
            <input id="tk-due" class="input" name="due_at" ${task?.status === 'done' ? 'readonly' : ''} type="datetime-local" required value="${defaultDue}">
          </div>
        </div>
        <div class="grid-2">
          <div class="field">
            <label for="tk-rem">Rappel</label>
            <input id="tk-rem" class="input" name="reminder_at" type="datetime-local" value="${task?.reminder_at ? toDatetimeLocalValue(task.reminder_at) : ''}">
          </div>
          <div class="field">
            <small id="schedule-note" role="status"></small>
            <button id="schedule-reset" class="btn btn-sm" type="button" hidden>${esc(labels.reset)}</button>
          </div>
        </div>
        <div class="grid-2">
          <div class="field">
            <label for="tk-priority">Priorité</label>
            <select id="tk-priority" class="select" name="priority">
              ${['low', 'normal', 'high']
                .map((p) => `<option value="${p}" ${(task?.priority || 'normal') === p ? 'selected' : ''}>${esc(t('priorities.' + p))}</option>`)
                .join('')}
            </select>
          </div>
          <div class="field">
            <label for="tk-diff">Difficulté</label>
            <select id="tk-diff" class="select" name="difficulty" ${task?.status === 'done' ? 'disabled' : ''}>
              ${['easy', 'medium', 'hard', 'major']
                .map((d) => `<option value="${d}" ${(task?.difficulty || 'medium') === d ? 'selected' : ''}>${esc(t('difficulties.' + d))}</option>`)
                .join('')}
            </select>
          </div>
        </div>
        <div class="field">
          <label for="tk-desc">Description / Notes</label>
          <textarea id="tk-desc" class="textarea" name="description">${esc(task?.description || '')}</textarea>
        </div>
        <div class="field">
          <label for="tk-subtasks">Sous-tâches (une par ligne)</label>
          <textarea id="tk-subtasks" class="textarea" name="subtasks_text" placeholder="Lire le cours&#10;Faire 5 exercices">${esc(subtasks.map((s) => (typeof s === 'string' ? s : s.title)).join('\n'))}</textarea>
        </div>
        ${
          !isEdit && store.role !== 'member'
            ? `<div class="field">
                <label for="tk-owner">Attribuer à</label>
                <select id="tk-owner" class="select" name="owner_id">
                  ${store.profiles
                    .map((p) => `<option value="${esc(p.id)}" ${p.id === store.user.id ? 'selected' : ''}>${esc(p.display_name)}</option>`)
                    .join('')}
                </select>
              </div>`
            : ''
        }
        <label class="row" style="font-size:0.875rem">
          <input type="checkbox" name="shared" ${task?.shared ? 'checked' : ''}>
          Partager cette tâche avec le groupe
        </label>
        <div class="row" style="justify-content:flex-end">
          <button type="button" id="cancel-task-modal" class="btn">${esc(t('common.cancel'))}</button>
          <button type="submit" class="btn btn-primary">${esc(t('common.save'))}</button>
        </div>
      </form>
    </div>
  `;

  document.body.appendChild(backdrop);

  const trigger = document.activeElement;
  const close = () => {
    backdrop.remove();
    if (trigger?.isConnected) trigger.focus({preventScroll:true});
  };
  backdrop.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
  });
  const form = backdrop.querySelector('#task-modal-form');
  bindSchedule(form, { task, defaultDueAt, language: store.language });
  form.elements.title.focus({ preventScroll: true });
  backdrop.querySelector('#close-task-modal').onclick = close;
  backdrop.querySelector('#cancel-task-modal').onclick = close;
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });

  backdrop.querySelector('#task-modal-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    btn.disabled = true;
    const fd = Object.fromEntries(new FormData(e.target));
    const parsedSubtasks = String(fd.subtasks_text || '')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((title, idx) => ({
        id: subtasks[idx]?.id || crypto.randomUUID(),
        title,
        done: Boolean(subtasks[idx]?.done),
      }));

    const payload = {
      title: fd.title.trim(),
      subject: fd.subject.trim(),
      chapter: fd.chapter?.trim() || null,
      description: fd.description?.trim() || null,
      priority: fd.priority,
      estimated_minutes: fd.estimated_minutes ? Number(fd.estimated_minutes) : null,
      starts_at: fd.starts_at ? new Date(fd.starts_at).toISOString() : null,
      due_at: new Date(fd.due_at).toISOString(),
      reminder_at: fd.reminder_at ? new Date(fd.reminder_at).toISOString() : null,
      recurrence: fd.recurrence || null,
      subtasks: parsedSubtasks,
      shared: Boolean(fd.shared),
    };

    if (fd.difficulty && task?.status !== 'done') {
      payload.difficulty = fd.difficulty;
    }
    if (!isEdit && fd.owner_id && fd.owner_id !== store.user.id) {
      payload.owner_id = fd.owner_id;
      payload.shared = false;
    }

    try {
      if (isEdit) {
        // Preserve precision of database timestamps when only text changes.
        for (const name of ['starts_at', 'due_at', 'reminder_at']) {
          if (task[name] && fd[name] === toDatetimeLocalValue(task[name])) delete payload[name];
        }
        await updateTask(task.id, payload);
      } else {
        await createTask(payload);
      }
      close();
      await onSaved?.();
    } catch (err) {
      showToast(formatError(err));
    } finally {
      btn.disabled = false;
    }
  });
}
