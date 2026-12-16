import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkspaceContext } from '@/app/providers/workspaceContext';
import type { Task } from '@/features/tasks/useTasks';
import type { MyWorkspace } from '@/features/workspace/useMyWorkspaces';
import { CalendarPage } from './CalendarPage';

let tasks: { data?: Partial<Task>[]; isPending: boolean; isError: boolean };
const refetch = vi.fn();
vi.mock('@/features/tasks/useTasks', () => ({ useTasks: () => ({ ...tasks, refetch }) }));

function Url() {
  return <output aria-label="url">{useLocation().search}</output>;
}

function setup(search = '') {
  render(
    <MemoryRouter initialEntries={[`/w/ws1/calendar${search}`]}>
      <WorkspaceContext.Provider value={{ workspace: { id: 'ws1' } as MyWorkspace, isOwner: true }}>
        <CalendarPage />
        <Url />
      </WorkspaceContext.Provider>
    </MemoryRouter>,
  );
  return userEvent.setup();
}

const url = () => screen.getByLabelText('url').textContent;
const month = () => screen.getByRole('heading', { level: 2 }).textContent;
const selectedDay = () =>
  screen.getAllByRole('button').find((b) => b.getAttribute('aria-pressed') === 'true');

beforeEach(() => {
  // "Today" is Dec 15, 2026. Only Date is faked, so clicks still work.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 15, 12, 0));
  tasks = { data: [], isPending: false, isError: false };
  refetch.mockClear();
});
afterEach(() => vi.useRealTimers());

describe('CalendarPage', () => {
  it('opens on today when the URL has no date', () => {
    setup();
    expect(month()).toBe('December 2026');
    expect(selectedDay()).toHaveAccessibleName(/^Tuesday, December 15/);
  });

  it('opens on the date in the URL', () => {
    setup('?date=2027-03-04');
    expect(month()).toBe('March 2027');
    expect(selectedDay()).toHaveAccessibleName(/^Thursday, March 4/);
  });

  it('falls back to today for a broken date', () => {
    setup('?date=2026-02-30');
    expect(month()).toBe('December 2026');
  });

  it('previous and next move by a month; Today comes back', async () => {
    const user = setup();
    await user.click(screen.getByRole('button', { name: 'Next month' }));
    expect(month()).toBe('January 2027');
    expect(url()).toBe('?date=2027-01-15');

    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(month()).toBe('November 2026');

    await user.click(screen.getByRole('button', { name: 'Today' }));
    expect(url()).toBe('?date=2026-12-15');
  });

  it('tapping a day selects it and puts it in the URL', async () => {
    const user = setup();
    await user.click(screen.getByRole('button', { name: /^Monday, December 21/ }));
    expect(selectedDay()).toHaveAccessibleName(/^Monday, December 21/);
    expect(url()).toBe('?date=2026-12-21');
  });

  it('shows how many tasks each day has', () => {
    tasks.data = [
      { id: 'a', due_date: '2026-12-21', status: 'pending' },
      { id: 'b', due_date: '2026-12-21', status: 'completed' },
    ];
    setup();
    expect(
      screen.getByRole('button', { name: 'Monday, December 21, 1 open, 1 done' }),
    ).toBeInTheDocument();
  });

  it('a load error offers Try again', async () => {
    tasks = { data: undefined, isPending: false, isError: true };
    const user = setup();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(refetch).toHaveBeenCalled();
  });
});
