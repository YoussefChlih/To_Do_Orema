import Sortable from 'sortablejs';
import { store } from '../../state/store.js';
import { t } from '../../i18n/index.js';
import { esc, showToast, formatError } from '../../utils/dom.js';
import { formatDate, isOverdue } from '../../utils/date.js';
import { TASK_XP } from '../../utils/scoring.js';
import { updateTaskStatus } from '../../services/supabase/tasks.js';
import { openTaskModal } from '../tasks/TaskEditorModal.js';

const COLUMNS = ['todo', 'doing', 'waiting', 'done'];
let instances = [];

export function destroyKanban() {
  for (const inst of instances) {
    try {
      inst.destroy();
    } catch {}
  }
  instances = [];
}

export function renderKanbanView(slot, { onRefresh }) {
  destroyKanban();
  const userId = store.user?.id;
  const myTasks = store.tasks.filter((tk) => tk.owner_id === userId);

  slot.innerHTML = `
    <div class="spread">
      <div>
        <h1>${esc(t('nav.kanban'))}</h1>
        <small>Glisse les cartes pour mettre à jour le statut et calculer les XP côté serveur.</small>
      </div>
      <button type="button" id="kanban-add" class="btn btn-primary btn-sm">
        <i data-lucide="plus"></i> ${esc(t('quickAdd'))}
      </button>
    </div>

    <div class="kanban-board">
      ${COLUMNS.map((col) => {
        const colTasks = myTasks.filter((tk) => tk.status === col);
        return `
          <section class="kanban-col" aria-label="${esc(t('statuses.' + col))}">
            <div class="spread">
              <h3>${esc(t('statuses.' + col))}</h3>
              <span class="pill pill-muted tabular">${colTasks.length}</span>
            </div>
            <div class="kanban-list" data-kanban-col="${col}">
              ${colTasks
                .map(
                  (tk) => `
                <article class="kanban-card" data-task-id="${tk.id}" tabindex="0">
                  <div class="spread" style="margin-bottom:6px">
                    <span class="pill pill-muted">${esc(tk.subject)}</span>
                    <span class="pill">${TASK_XP[tk.difficulty] || 15} XP</span>
                  </div>
                  <div style="font-weight:600;margin-bottom:4px">${esc(tk.title)}</div>
                  <div class="spread">
                    <small style="${isOverdue(tk) ? 'color:var(--danger)' : ''}">${formatDate(tk.due_at, store.language)}</small>
                    <select class="select" style="width:auto;padding:2px 6px;font-size:0.75rem" data-kb-move="${tk.id}" aria-label="Déplacer ${esc(tk.title)}">
                      ${COLUMNS.map((c) => `<option value="${c}" ${c === tk.status ? 'selected' : ''}>${esc(t('statuses.' + c))}</option>`).join('')}
                    </select>
                  </div>
                </article>`
                )
                .join('')}
            </div>
          </section>`;
      }).join('')}
    </div>
  `;

  slot.querySelector('#kanban-add')?.addEventListener('click', () => {
    openTaskModal({ onSaved: onRefresh });
  });

  slot.querySelectorAll('[data-kb-move]').forEach((sel) => {
    sel.addEventListener('change', async () => {
      try {
        await updateTaskStatus(sel.dataset.kbMove, sel.value);
        await onRefresh();
      } catch (err) {
        showToast(formatError(err));
        await onRefresh();
      }
    });
  });

  slot.querySelectorAll('[data-kanban-col]').forEach((listEl) => {
    const sortable = Sortable.create(listEl, {
      group: 'orema-kanban',
      animation: 150,
      ghostClass: 'sortable-ghost',
      onEnd: async (evt) => {
        const taskId = evt.item?.dataset?.taskId;
        const newStatus = evt.to?.dataset?.kanbanCol;
        const oldStatus = evt.from?.dataset?.kanbanCol;
        if (!taskId || !newStatus || newStatus === oldStatus) return;

        // Optimistic UI update + rollback on failure
        const task = store.tasks.find((tk) => tk.id === taskId);
        const prevStatus = task?.status;
        if (task) task.status = newStatus;

        try {
          await updateTaskStatus(taskId, newStatus);
          await onRefresh();
        } catch (err) {
          if (task && prevStatus) task.status = prevStatus;
          showToast(formatError(err));
          renderKanbanView(slot, { onRefresh });
        }
      },
    });
    instances.push(sortable);
  });
}
