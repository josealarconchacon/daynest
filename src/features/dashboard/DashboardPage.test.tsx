import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Task } from '@/features/tasks/useTasks';
import { DashboardPage } from './DashboardPage';

let tasks: { data?: Partial<Task>[]; isPending: boolean; isError: boolean };
let categories: { data?: { id: string }[]; isPending: boolean };
const refetch = vi.fn();
const openCreate = vi.fn();

vi.mock('@/app/providers/authContext', () => ({
  useAuth: () => ({ profile: { display_name: 'Maya' } }),
}));
vi.mock('@/app/providers/workspaceContext', () => ({
  useWorkspace: () => ({ workspace: { id: 'ws1', displayName: 'Maya' } }),
}));
vi.mock('@/features/categories/categoryDialogsContext', () => ({
  useCategoryDialogs: () => ({ openCreate }),
}));
vi.mock('@/features/categories/useCategories', () => ({ useCategories: () => categories }));
vi.mock('@/features/tasks/useTasks', () => ({ useTasks: () => ({ ...tasks, refetch }) }));
vi.mock('@/features/tasks/EditTaskDialog', () => ({
  EditTaskDialog: ({ task }: { task: Task }) => (
    <div role="dialog" aria-label={`Edit ${task.title}`} />
  ),
}));
vi.mock('@/features/tasks/NewTaskButton', () => ({
  NewTaskButton: ({ label }: { label: string }) => <button type="button">{label}</button>,
}));

const task = (id: string, patch: Partial<Task> = {}): Partial<Task> => ({
  id,
  title: id,
  category_id: null,
  due_date: null,
  due_time: null,
  priority: 'medium',
  status: 'pending',
  completed_at: null,
  created_at: '2026-12-01T10:00:00Z',
  updated_at: '2026-12-01T10:00:00Z',
  ...patch,
});

function setup() {
  render(
    <MemoryRouter initialEntries={['/w/ws1']}>
      <Routes>
        <Route path="/w/:workspaceId" element={<DashboardPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  // "Today" is Dec 5, 2026.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 5, 9, 0));
  tasks = { data: [], isPending: false, isError: false };
  categories = { data: [], isPending: false };
  refetch.mockClear();
  openCreate.mockClear();
});
afterEach(() => vi.useRealTimers());

const stat = (label: string) => screen.getByRole('link', { name: new RegExp(`^${label}`) });

describe('DashboardPage', () => {
  it('a new workspace shows "Start organizing your day"', async () => {
    setup();
    expect(screen.getByRole('heading', { name: 'Good morning, Maya' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Create Category' }));
    expect(openCreate).toHaveBeenCalled();
  });

  it('categories but no tasks shows "No tasks yet" with Add task', () => {
    categories = { data: [{ id: 'c1' }], isPending: false };
    setup();
    expect(screen.getByText('No tasks yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add task' })).toBeInTheDocument();
  });

  it('with tasks, shows the stats and today’s progress', () => {
    tasks.data = [
      task('a', { due_date: '2026-12-05' }),
      task('b', {
        due_date: '2026-12-05',
        status: 'completed',
        completed_at: '2026-12-05T08:00:00Z',
      }),
      task('c', { due_date: '2026-12-01' }),
      task('d'),
    ];
    setup();
    expect(stat('Due today')).toHaveTextContent('1');
    expect(stat('Pending')).toHaveTextContent('3');
    expect(stat('Completed')).toHaveTextContent('1');
    expect(stat('Overdue')).toHaveTextContent('1');
    expect(screen.getByText('1 of 2 done')).toBeInTheDocument();
    expect(screen.queryByText('Start organizing your day')).toBeNull();
  });

  it('shows a skeleton while loading', () => {
    tasks = { data: undefined, isPending: true, isError: false };
    setup();
    expect(screen.queryByRole('link', { name: /^Due today/ })).toBeNull();
    expect(screen.queryByText('Start organizing your day')).toBeNull();
  });

  it('a load error offers Try again', async () => {
    tasks = { data: undefined, isPending: false, isError: true };
    setup();
    expect(screen.getByRole('alert')).toHaveTextContent("We couldn't load your tasks.");
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(refetch).toHaveBeenCalled();
  });

  it('lists the next upcoming tasks and the most recently changed', () => {
    tasks.data = [
      task('Dentist', { due_date: '2026-12-08', updated_at: '2026-12-04T10:00:00Z' }),
      task('Pay rent', { due_date: '2026-12-06', updated_at: '2026-12-02T10:00:00Z' }),
      task('Buy milk', { due_date: '2026-12-05', updated_at: '2026-12-05T08:00:00Z' }),
    ];
    setup();
    const upcoming = screen.getByRole('region', { name: 'Upcoming' });
    expect(
      within(upcoming)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual([expect.stringContaining('Pay rent'), expect.stringContaining('Dentist')]);
    const recent = screen.getByRole('region', { name: 'Recently changed' });
    expect(
      within(recent)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual([
      expect.stringContaining('Buy milk'),
      expect.stringContaining('Dentist'),
      expect.stringContaining('Pay rent'),
    ]);
  });

  it('tapping a task opens it for editing', async () => {
    tasks.data = [task('Dentist', { due_date: '2026-12-08' })];
    setup();
    const upcoming = screen.getByRole('region', { name: 'Upcoming' });
    await userEvent.click(within(upcoming).getByRole('button', { name: /Dentist/ }));
    expect(screen.getByRole('dialog', { name: 'Edit Dentist' })).toBeInTheDocument();
  });

  it('rolls the stats over at local midnight (page left open)', () => {
    vi.useFakeTimers(); // timers too, so the midnight timeout can fire
    vi.setSystemTime(new Date(2026, 11, 5, 23, 59, 30));
    tasks.data = [task('Buy milk', { due_date: '2026-12-05' })];
    setup();
    expect(screen.getByText('Saturday, December 5')).toBeInTheDocument();
    expect(stat('Due today')).toHaveTextContent('1');
    expect(stat('Overdue')).toHaveTextContent('0');

    act(() => vi.advanceTimersByTime(31_000));
    expect(screen.getByText('Sunday, December 6')).toBeInTheDocument();
    expect(stat('Due today')).toHaveTextContent('0');
    expect(stat('Overdue')).toHaveTextContent('1');
    expect(screen.getByText('Nothing due today')).toBeInTheDocument();
  });

  it('links to the Calendar (phones reach it from Home)', () => {
    setup();
    expect(screen.getByRole('link', { name: 'Calendar' })).toHaveAttribute(
      'href',
      '/w/ws1/calendar',
    );
  });
});
