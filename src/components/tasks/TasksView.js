import { store, setState } from '../../state/store.js';
import { t } from '../../i18n/index.js';
import { esc, showToast, formatError } from '../../utils/dom.js';
import { formatDateTime, isDueToday, isOverdue } from '../../utils/date.js';
import { TASK_XP } from '../../utils/scoring.js';
import { updateTask, updateTaskStatus, deleteTask } from '../../services/supabase/tasks.js';
import { openTaskModal } from './TaskEditorModal.js';

export function renderTasksView(slot, { onRefresh }) {
  const userId = store.user?.id;
  const view = store.taskView || 'list';
  const q = (store.searchQuery || '').trim().toLowerCase();

  const myTasks = store.tasks.filter((tk) => tk.owner_id === userId);
  let filtered = myTasks;

  if (view === 'unfinished') filtered = myTasks.filter((tk) => tk.status !== 'done');
  else if (view === 'today') filtered = myTasks.filter((tk) => isDueToday(tk));
  else if (view === 'upcoming') filtered = myTasks.filter((tk) => tk.status !== 'done' && !isOverdue(tk));
  else if (view === 'completed') filtered = myTasks.filter((tk) => tk.status === 'done');
  else if (view === 'overdue') filtered = myTasks.filter((tk) => isOverdue(tk));
  else if (view === 'shared') filtered = store.tasks.filter((tk) => tk.shared);

  if (q) {
    filtered = filtered.filter(
      (tk) =>
        tk.title.toLowerCase().includes(q) ||
        tk.subject.toLowerCase().includes(q) ||
        (tk.chapter || '').toLowerCase().includes(q)
    );
  }

  const subjects = [...new Set(myTasks.map((tk) => tk.subject).filter(Boolean))];
  const views = ['list', 'unfinished', 'today', 'upcoming', 'overdue', 'completed', 'shared'];

  slot.innerHTML = `
    <div class="spread">
      <div>
        <h1>${esc(t('nav.tasks'))}</h1>
        <small>${filtered.length} tâche(s)</small>
      </div>
      <div class="row">
        <button type="button" id="btn-new-task" class="btn btn-primary btn-sm">
          <i data-lucide="plus"></i> ${esc(t('quickAdd'))}
        </button>
      </div>
    </div>

    <div class="row">
      ${views
        .map(
          (v) => `
        <button type="button" class="btn btn-sm ${view === v ? 'btn-primary' : ''}" aria-pressed="${view === v}" data-task-view="${v}">
          ${esc(t(v === 'unfinished' ? v : 'views.' + v))}
        </button>`
        )
        .join('')}
    </div>

    ${
      subjects.length
        ? `<div class="row" style="gap:6px">
            ${subjects
              .map((subj) => {
                const count = myTasks.filter((tk) => tk.subject === subj && tk.status !== 'done').length;
                return `<span class="pill pill-muted">${esc(subj)} (${count})</span>`;
              })
              .join('')}
          </div>`
        : ''
    }

    <div class="card stack">
      ${
        filtered.length
          ? filtered
              .map((tk) => {
                const own = tk.owner_id === userId;
                const done = tk.status === 'done';
                const late = isOverdue(tk);
                const subtasks = Array.isArray(tk.subtasks) ? tk.subtasks : [];
                const ownerName = store.profiles.find((p) => p.id === tk.owner_id)?.display_name || 'Étudiant';
                return `
              <div class="task-item ${done ? 'done' : ''}">
                <div class="stack grow" style="gap:6px">
                  <div class="row">
                    <strong>${esc(tk.title)}</strong>
                    <span class="pill pill-muted">${esc(tk.subject)}${tk.chapter ? ' · ' + esc(tk.chapter) : ''}</span>
                    ${tk.priority === 'high' ? '<span class="pill pill-danger">Haute</span>' : ''}
                    ${late ? '<span class="pill pill-warning">En retard</span>' : ''}
                    ${tk.shared ? '<span class="pill">Partagée</span>' : ''}
                  </div>
                  <small>
                    Échéance : ${formatDateTime(tk.due_at, store.language)}
                    ${tk.estimated_minutes ? ` · ${tk.estimated_minutes} min` : ''}
                    ${!own ? ` · ${esc(ownerName)}` : ''}
                  </small>
                  ${tk.description ? `<p style="font-size:0.85rem;color:var(--text-muted)">${esc(tk.description)}</p>` : ''}
                  ${
                    subtasks.length
                      ? `<div class="stack" style="gap:4px;margin-top:4px">
                          ${subtasks
                            .map(
                              (st, idx) => `
                            <label class="row" style="font-size:0.82rem;gap:6px">
                              <input type="checkbox" ${st.done ? 'checked' : ''} ${own ? '' : 'disabled'} data-subtask-task="${tk.id}" data-subtask-idx="${idx}">
                              <span style="${st.done ? 'text-decoration:line-through;color:var(--text-subtle)' : ''}">${esc(st.title || st)}</span>
                            </label>`
                            )
                            .join('')}
                        </div>`
                      : ''
                  }
                </div>

                <div class="row" style="flex-shrink:0">
                  <span class="pill">${TASK_XP[tk.difficulty] || 15} XP</span>
                  ${
                    own
                      ? `<select class="select" style="width:auto;padding:5px 8px" data-status-id="${tk.id}" aria-label="${esc(tk.title)} — ${esc(t('statuses.' + tk.status))}">
                          ${['todo', 'doing', 'waiting', 'done']
                            .map((s) => `<option value="${s}" ${tk.status === s ? 'selected' : ''}>${esc(t('statuses.' + s))}</option>`)
                            .join('')}
                        </select>
                        <button type="button" class="btn btn-icon btn-sm" data-edit-task="${tk.id}" aria-label="${esc(t('common.edit'))}">
                          <i data-lucide="pencil"></i>
                        </button>
                        ${
                          !done && tk.created_by === userId
                            ? `<button type="button" class="btn btn-danger btn-icon btn-sm" data-delete-task="${tk.id}" aria-label="${esc(t('common.delete'))}">
                                <i data-lucide="trash-2"></i>
                              </button>`
                            : ''
                        }`
                      : `<span class="pill pill-muted">${esc(t('statuses.' + tk.status))}</span>`
                  }
                </div>
              </div>`;
              })
              .join('')
          : `<p class="muted">${esc(t('dashboard.emptyTasks'))}</p>`
      }
    </div>
  `;

  slot.querySelector('#btn-new-task')?.addEventListener('click', () => {
    openTaskModal({ onSaved: onRefresh });
  });

  slot.querySelectorAll('[data-task-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setState({ taskView: btn.dataset.taskView });
      renderTasksView(slot, { onRefresh });
    });
  });

  slot.querySelectorAll('[data-status-id]').forEach((sel) => {
    sel.addEventListener('change', async () => {
      try {
        await updateTaskStatus(sel.dataset.statusId, sel.value);
        await onRefresh();
      } catch (err) {
        showToast(formatError(err));
        await onRefresh();
      }
    });
  });

  slot.querySelectorAll('[data-edit-task]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const task = store.tasks.find((tk) => tk.id === btn.dataset.editTask);
      if (task) openTaskModal({ task, onSaved: onRefresh });
    });
  });

  slot.querySelectorAll('[data-delete-task]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (!confirm(t('common.confirmDelete'))) return;
      try {
        await deleteTask(btn.dataset.deleteTask);
        await onRefresh();
      } catch (err) {
        showToast(formatError(err));
      }
    });
  });

  slot.querySelectorAll('[data-subtask-task]').forEach((cb) => {
    cb.addEventListener('change', async () => {
      const task = store.tasks.find((tk) => tk.id === cb.dataset.subtaskTask);
      if (!task) return;
      const idx = Number(cb.dataset.subtaskIdx);
      const nextSubtasks = (task.subtasks || []).map((st, i) =>
        i === idx ? { ...(typeof st === 'string' ? { title: st } : st), done: cb.checked } : st
      );
      try {
        await updateTask(task.id, { subtasks: nextSubtasks });
        await onRefresh();
      } catch (err) {
        showToast(formatError(err));
      }
    });
  });
}
