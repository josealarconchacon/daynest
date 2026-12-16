import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MonthGrid } from './MonthGrid';
import type { DayCount } from './month';

function setup(counts = new Map<string, DayCount>()) {
  const onSelect = vi.fn();
  render(
    <MonthGrid
      month="2026-12-15"
      selected="2026-12-15"
      today="2026-12-10"
      counts={counts}
      onSelect={onSelect}
    />,
  );
  return { onSelect };
}

const day = (name: RegExp | string) => screen.getByRole('button', { name });

describe('MonthGrid', () => {
  it('has Sunday-first columns and whole weeks', () => {
    setup();
    const headers = screen.getAllByRole('columnheader').map((th) => th.textContent);
    expect(headers).toEqual(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
    // Dec 2026: Nov 29 to Jan 2, 5 weeks.
    expect(screen.getAllByRole('button')).toHaveLength(35);
  });

  it('marks the selected day and today', () => {
    setup();
    expect(day(/^Tuesday, December 15/)).toHaveAttribute('aria-pressed', 'true');
    expect(day(/^Thursday, December 10/)).toHaveAttribute('aria-current', 'date');
    expect(day(/^Wednesday, December 16/)).toHaveAttribute('aria-pressed', 'false');
  });

  it('says how many tasks a day has', () => {
    setup(
      new Map([
        ['2026-12-16', { open: 2, done: 1 }],
        ['2026-12-17', { open: 0, done: 3 }],
      ]),
    );
    expect(day('Wednesday, December 16, 2 open, 1 done')).toBeInTheDocument();
    expect(day('Thursday, December 17, 3 done')).toBeInTheDocument();
    expect(day('Friday, December 18')).toBeInTheDocument();
  });

  it('dims the days from the next and previous months', () => {
    setup();
    expect(day(/^Sunday, November 29/)).toHaveClass('text-muted/60');
    expect(day(/^Friday, December 18/)).not.toHaveClass('text-muted/60');
  });

  it('tapping a day selects it, including outside the month', async () => {
    const { onSelect } = setup();
    await userEvent.click(day(/^Friday, December 18/));
    expect(onSelect).toHaveBeenLastCalledWith('2026-12-18');
    await userEvent.click(day(/^Saturday, January 2/));
    expect(onSelect).toHaveBeenLastCalledWith('2027-01-02');
  });
});
