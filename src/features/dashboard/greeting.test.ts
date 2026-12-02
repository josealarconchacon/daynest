import { describe, expect, it } from 'vitest';
import { initials } from '@/lib/initials';
import { greeting, longDate } from './greeting';

const at = (h: number) => new Date(2026, 11, 1, h, 30);

describe('greeting (local time)', () => {
  it.each([
    [3, 'Good evening, Maya'],
    [8, 'Good morning, Maya'],
    [13, 'Good afternoon, Maya'],
    [20, 'Good evening, Maya'],
  ])('%i:30 → %s', (h, expected) => {
    expect(greeting(at(h), 'Maya Lopez')).toBe(expected);
  });

  it('omits the name when blank', () => {
    expect(greeting(at(9), '  ')).toBe('Good morning');
  });

  it('formats the long date', () => {
    expect(longDate(at(9))).toBe('Tuesday, December 1');
  });
});

describe('initials', () => {
  it.each([
    ['Maya Lopez', 'ML'],
    ['sam', 'S'],
    ['Ana María de la Cruz', 'AC'],
    ['', '?'],
  ])('%s → %s', (name, expected) => {
    expect(initials(name)).toBe(expected);
  });
});
