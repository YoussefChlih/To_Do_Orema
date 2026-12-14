import { toDatetimeLocalValue as local } from '../../utils/date.js';

const minute = 60_000;
const quarter = 15 * minute;

// Values use the device's local clock, like the datetime-local controls.
// Add elapsed minutes before formatting so crossing midnight rolls the date.
export function suggestSchedule({ minutes, start, due, now = Date.now() }) {
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) return null;
  const duration = minutes * minute;
  const from = start ? Date.parse(start) : due ? Date.parse(due) - duration
    : Math.ceil((now + 15 * minute) / quarter) * quarter;
  const until = due ? Date.parse(due) : from + duration;
  if (!Number.isFinite(from) || !Number.isFinite(until)) return null;

  // If less than ten minutes remain, suggest the start itself instead.
  const reminder = from - 10 * minute > now ? from - 10 * minute : from;
  return {
    start: local(from),
    due: local(until),
    reminder: reminder > now ? local(reminder) : '',
    fits: until - from === duration,
  };
}

export function bindSchedule(form, { task, defaultDueAt, language }) {
  const { starts_at: start, due_at: due, reminder_at: reminder,
    estimated_minutes: duration, recurrence } = form.elements;
  const note = form.querySelector('#schedule-note');
  const reset = form.querySelector('#schedule-reset');
  const presets = form.querySelectorAll('[data-minutes]');
  const locked = task?.status === 'done';
  const fixed = new Set();
  if (defaultDueAt || task?.due_at) fixed.add(due);
  if (task?.starts_at) fixed.add(start);
  if (task?.reminder_at) fixed.add(reminder);
  const fmt = new Intl.DateTimeFormat(language, {weekday:'short', day:'numeric',
    month:'short', hour:'2-digit', minute:'2-digit'});
  const text = {
    fr: ['Choisis une durée pour proposer les horaires.', 'Les horaires saisis diffèrent de la durée estimée.', 'Début', 'Rappel', 'Sans rappel', 'Choisis une échéance après le début.', 'Le rappel doit précéder ou coïncider avec l’échéance.'],
    en: ['Choose a duration to suggest times.', 'Your times differ from the estimate.', 'Start', 'Reminder', 'No reminder', 'Choose a deadline after the start.', 'The reminder must be at or before the deadline.'],
    ar: ['اختر المدة لاقتراح المواعيد.', 'التوقيت المحدد يختلف عن المدة المقدرة.', 'البداية', 'تذكير', 'بدون تذكير', 'اختر موعد انتهاء بعد البداية.', 'يجب ألا يتجاوز التذكير موعد الانتهاء.'],
  }[language] || [];

  function update(calculate = true) {
    const minutes = duration.valueAsNumber;
    presets.forEach(b => b.setAttribute('aria-pressed', Number(b.dataset.minutes) === minutes));
    const suggestion = suggestSchedule({
      minutes, start: fixed.has(start) && start.value, due: fixed.has(due) && due.value,
    });
    if (calculate && suggestion && !locked) {
      if (!fixed.has(start)) start.value = suggestion.start;
      if (!fixed.has(due)) due.value = suggestion.due;
      if (!fixed.has(reminder)) reminder.value = suggestion.reminder;
    }

    const invalidDue = start.value && due.value && start.value > due.value;
    const invalidReminder = due.value && reminder.value && reminder.value > due.value;
    due.setCustomValidity(invalidDue ? text[5] : '');
    reminder.setCustomValidity(invalidReminder ? text[6] : '');
    reset.hidden = locked || !suggestion || (!fixed.has(due) && !fixed.has(reminder));
    const summary = [
      start.value && text[2] + ' ' + fmt.format(new Date(start.value)),
      due.value && '→ ' + fmt.format(new Date(due.value)),
      reminder.value ? text[3] + ' ' + fmt.format(new Date(reminder.value)) : text[4],
    ].filter(Boolean).join(' · ');
    note.textContent = due.validationMessage || reminder.validationMessage ||
      (!suggestion ? text[0] : !suggestion.fits ? text[1] : summary);
  }

  presets.forEach(b => b.onclick = () => {
    duration.value = b.dataset.minutes;
    update();
  });
  duration.oninput = () => update();
  recurrence.onchange = () => {
    if (recurrence.value && !duration.value) duration.value = '45';
    update();
  };
  for (const field of [start, due, reminder]) {
    field.oninput = () => {
      // An explicitly cleared reminder means the user wants no reminder.
      fixed.add(field);
      update(false);
    };
    field.onchange = () => {
      if (!field.value && field !== reminder) fixed.delete(field);
      update();
    };
  }
  reset.onclick = () => {
    fixed.delete(due);
    fixed.delete(reminder);
    if (start.value) fixed.add(start);
    update();
  };
  update(false);
}
