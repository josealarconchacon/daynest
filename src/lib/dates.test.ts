import { describe, expect, it } from 'vitest';
import { addDaysIso, formatDay, formatDue, formatTime, todayLocal } from './dates';

describe('todayLocal', () => {
  it('uses the local calendar date, not UTC', () => {
    // 11:30 PM local on Dec 5 is already Dec 6 in UTC for anyone west of UTC.
    expect(todayLocal(new Date(2026, 11, 5, 23, 30))).toBe('2026-12-05');
    expect(todayLocal(new Date(2026, 11, 6, 0, 5))).toBe('2026-12-06');
  });
});

describe('addDaysIso', () => {
  it('crosses month and year boundaries', () => {
    expect(addDaysIso('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysIso('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('formatTime', () => {
  it.each([
    ['15:30:00', '3:30 PM'],
    ['09:05', '9:05 AM'],
    ['00:00:00', '12:00 AM'],
  ])('%s → %s', (input, expected) => {
    expect(formatTime(input)).toBe(expected);
  });
});

describe('formatDay', () => {
  const today = '2026-12-05';
  it.each([
    ['2026-12-05', 'Today'],
    ['2026-12-06', 'Tomorrow'],
    ['2026-12-04', 'Yesterday'],
    ['2026-12-08', 'Tue, Dec 8'],
    ['2027-01-15', 'Jan 15, 2027'],
  ])('%s → %s', (date, expected) => {
    expect(formatDay(date, today)).toBe(expected);
  });
});

describe('formatDue', () => {
  it('combines day and time', () => {
    expect(formatDue('2026-12-05', '15:30:00', '2026-12-05')).toBe('Today · 3:30 PM');
    expect(formatDue('2026-12-06', null, '2026-12-05')).toBe('Tomorrow');
  });

  it('is null without a due date', () => {
    expect(formatDue(null, null, '2026-12-05')).toBeNull();
  });
});
