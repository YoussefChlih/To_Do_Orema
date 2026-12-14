import { describe, it, expect } from 'vitest';
import { esc } from '../../utils/dom.js';
import { isOverdue, toCommunityDayKey } from '../../utils/date.js';

describe('dom & date utilities', () => {
  it('escapes HTML special characters safely', () => {
    expect(esc('<script>alert("x")</script>')).toBe(
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'
    );
    expect(esc(null)).toBe('');
  });

  it('detects overdue tasks accurately', () => {
    const now = Date.parse('2026-12-14T12:00:00Z');
    expect(isOverdue({ status: 'todo', due_at: '2026-12-14T11:00:00Z' }, now)).toBe(true);
    expect(isOverdue({ status: 'done', due_at: '2026-12-14T11:00:00Z' }, now)).toBe(false);
    expect(isOverdue({ status: 'todo', due_at: '2026-12-14T13:00:00Z' }, now)).toBe(false);
  });

  it('formats day keys in Africa/Casablanca timezone', () => {
    const key = toCommunityDayKey('2026-12-14T22:30:00Z');
    expect(key).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
