import { Calendar } from '@fullcalendar/core';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import listPlugin from '@fullcalendar/list';
import interactionPlugin from '@fullcalendar/interaction';
import { store } from '../../state/store.js';
import { t } from '../../i18n/index.js';
import { esc, showToast, formatError } from '../../utils/dom.js';
import { updateTask } from '../../services/supabase/tasks.js';
import { openTaskModal } from '../tasks/TaskEditorModal.js';

let calendarInstance = null;

const SUBJECT_PALETTE = ['#5B5BD6', '#0D9488', '#D97706', '#DB2777', '#2563EB', '#7C3AED'];

function colorForSubject(subject = '') {
  let hash = 0;
  for (let i = 0; i < subject.length; i++) {
    hash = (hash * 31 + subject.charCodeAt(i)) | 0;
  }
  return SUBJECT_PALETTE[Math.abs(hash) % SUBJECT_PALETTE.length];
}

export function destroyCalendar() {
  if (calendarInstance) {
    calendarInstance.destroy();
    calendarInstance = null;
  }
}

export function renderCalendarView(slot, { onRefresh }) {
  destroyCalendar();
  const userId = store.user?.id;
  const myTasks = store.tasks.filter((tk) => tk.owner_id === userId);

  slot.innerHTML = `
    <div class="spread">
      <div>
        <h1>${esc(t('nav.calendar'))}</h1>
        <small>Clique sur un jour pour planifier ou glisse une tâche pour la reprogrammer.</small>
      </div>
      <button type="button" id="cal-add-task" class="btn btn-primary btn-sm">
        <i data-lucide="plus"></i> ${esc(t('quickAdd'))}
      </button>
    </div>
    <div class="card">
      <div id="orema-fullcalendar"></div>
    </div>
  `;

  slot.querySelector('#cal-add-task')?.addEventListener('click', () => {
    openTaskModal({ onSaved: onRefresh });
  });

  const calEl = slot.querySelector('#orema-fullcalendar');
  if (!calEl) return;

  const events = myTasks.map((tk) => {
    const start = tk.starts_at || tk.due_at;
    const end = tk.due_at;
    const color = tk.status === 'done' ? '#16A34A' : colorForSubject(tk.subject);
    return {
      id: tk.id,
      title: `[${tk.subject}] ${tk.title}`,
      start,
      end,
      allDay: !tk.starts_at,
      backgroundColor: color,
      borderColor: color,
    };
  });

  calendarInstance = new Calendar(calEl, {
    plugins: [dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin],
    height: 'auto',
    initialView: window.innerWidth < 768 ? 'listWeek' : 'dayGridMonth',
    locale: store.language === 'ar' ? 'ar' : store.language === 'en' ? 'en' : 'fr',
    direction: store.language === 'ar' ? 'rtl' : 'ltr',
    headerToolbar: {
      left: 'prev,next today',
      center: 'title',
      right: 'dayGridMonth,timeGridWeek,timeGridDay,listWeek',
    },
    editable: true,
    selectable: true,
    events,
    dateClick: (info) => {
      const due = new Date(info.date);
      due.setHours(18, 0, 0, 0);
      openTaskModal({ defaultDueAt: due.toISOString(), onSaved: onRefresh });
    },
    eventClick: (info) => {
      const task = myTasks.find((tk) => tk.id === info.event.id);
      if (task) openTaskModal({ task, onSaved: onRefresh });
    },
    eventDrop: async (info) => {
      const task = myTasks.find((tk) => tk.id === info.event.id);
      if (!task) return;
      const newDue = (info.event.end || info.event.start).toISOString();
      const newStart = task.starts_at ? info.event.start.toISOString() : null;
      try {
        await updateTask(task.id, {
          ...(newStart ? { starts_at: newStart } : {}),
          due_at: newDue,
        });
        await onRefresh();
      } catch (err) {
        info.revert();
        showToast(formatError(err));
      }
    },
    eventResize: async (info) => {
      const task = myTasks.find((tk) => tk.id === info.event.id);
      if (!task || !info.event.end) return;
      try {
        await updateTask(task.id, {
          starts_at: info.event.start.toISOString(),
          due_at: info.event.end.toISOString(),
        });
        await onRefresh();
      } catch (err) {
        info.revert();
        showToast(formatError(err));
      }
    },
  });

  calendarInstance.render();
}
