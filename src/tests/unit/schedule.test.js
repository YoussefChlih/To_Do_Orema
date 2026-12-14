import { it, expect } from 'vitest';
import { suggestSchedule } from '../../components/tasks/schedule.js';

const now = Date.parse('2026-04-01T10:11');
it('offers a future reminder and rolls over midnight', () => {
  expect(suggestSchedule({ minutes: 45, start: '2026-04-01T23:45', now })).toEqual({
    start: '2026-04-01T23:45', due: '2026-04-02T00:30', reminder: '2026-04-01T23:35', fits: true,
  });
});
it('uses a calendar deadline as the anchor', () => {
  expect(suggestSchedule({ minutes: 60, due: '2026-04-01T16:00', now }).start).toBe('2026-04-01T15:00');
});
it('uses the start for an imminent session and skips past reminders', () => {
  expect(suggestSchedule({ minutes: 25, start: '2026-04-01T10:15', now }).reminder).toBe('2026-04-01T10:15');
  expect(suggestSchedule({ minutes: 25, start: '2026-04-01T09:15', now }).reminder).toBe('');
});
it('reports a mismatch without overwriting manual dates', () => {
  expect(suggestSchedule({ minutes: 25, start: '2026-04-01T12:00', due: '2026-04-01T13:00', now })).toMatchObject({
    due: '2026-04-01T13:00', fits: false,
  });
});
it('only calculates with valid minutes', () => {
  for (const minutes of [0, -1, 1441, NaN, 1.5]) expect(suggestSchedule({minutes})).toBeNull();
});
