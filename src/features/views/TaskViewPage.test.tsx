import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkspaceContext } from '@/app/providers/workspaceContext';
import type { Task } from '@/features/tasks/useTasks';
import type { MyWorkspace } from '@/features/workspace/useMyWorkspaces';
import { TaskViewPage } from './TaskViewPage';

let tasks: Partial<Task>[] = [];
let breakpoint: 'mobile' | 'desktop' = 'desktop';

vi.mock('@/features/tasks/useTasks', () => ({
  useTasks: () => ({ data: tasks, isPending: false, isError: false, refetch: vi.fn() }),
}));
vi.mock('@/features/categories/useCategories', () => ({
  useCategories: () => ({ data: [{ id: 'c1', name: 'Home', color: 'green', icon: null }] }),
}));
// Toggle spy: tests check what the page sends, not the save itself.
const toggle = { mutate: vi.fn(), isPending: false };
vi.mock('@/features/tasks/useTaskMutations', () => ({
  useCreateTask: () => ({}),
  useToggleTask: () => toggle,
}));
vi.mock('@/lib/breakpoints', () => ({ useBreakpoint: () => breakpoint }));

// Fields the page reads; the rest don't matter here.
const task = (title: string, patch: Partial<Task> = {}): Partial<Task> => ({
  id: title,
  title,
  category_id: null,
  due_date: null,
  due_time: null,
  priority: 'medium',
  status: 'pending',
  completed_at: null,
  created_at: '2026-12-01T10:00:00Z',
  ...patch,
});

function setup(view: Parameters<typeof TaskViewPage>[0]['view']) {
  render(
    <WorkspaceContext.Provider value={{ workspace: { id: 'ws1' } as MyWorkspace, isOwner: true }}>
      <TaskViewPage view={view} />
    </WorkspaceContext.Provider>,
  );
}

beforeEach(() => {
  // "Today" is Dec 5, 2026. Only Date is faked, so clicks still work.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 5, 12, 0));
  breakpoint = 'desktop';
  toggle.mutate.mockClear();
  toggle.isPending = false;
  tasks = [
    task('Pay rent', { due_date: '2026-12-04' }),
    task('Buy milk', { due_date: '2026-12-05' }),
    task('Dentist', { due_date: '2026-12-06', category_id: 'c1' }),
    task('Read a book'),
    task('Laundry', { status: 'completed', completed_at: '2026-12-03T09:00:00Z' }),
  ];
});
afterEach(() => vi.useRealTimers());

describe('TaskViewPage (§3.5)', () => {
  it.each([
    ['today', ['Buy milk']],
    ['upcoming', ['Dentist']],
    ['overdue', ['Pay rent']],
    ['completed', ['Laundry']],
  ] as const)('%s shows only its tasks', (view, expected) => {
    setup(view);
    expect(screen.getAllByRole('listitem')).toHaveLength(expected.length);
    expect(screen.getByText(expected[0])).toBeInTheDocument();
  });

  it('all tasks shows everything, open first', () => {
    setup('all');
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
    expect(screen.getAllByRole('listitem').at(-1)).toHaveTextContent('Laundry');
  });

  it('shows the category on rows that have one', () => {
    setup('upcoming');
    expect(within(screen.getByRole('listitem')).getByText('Home')).toBeInTheDocument();
  });

  it.each([
    ['today', 'Nothing due today', true],
    ['upcoming', 'Nothing coming up', true],
    ['overdue', "You're all caught up", false],
    ['completed', 'No completed tasks yet', false],
    ['all', 'No tasks yet', true],
  ] as const)('%s empty state: "%s" (Add task: %s)', (view, title, canAdd) => {
    tasks = [];
    setup(view);
    expect(screen.getByText(title)).toBeInTheDocument();
    expect(!!screen.queryByRole('button', { name: 'Add task' })).toBe(canAdd);
  });

  it('Add task on Today defaults the due date to today', async () => {
    tasks = [];
    setup('today');
    await userEvent.setup().click(screen.getByRole('button', { name: 'Add task' }));
    expect(screen.getByLabelText('Due date')).toHaveValue('2026-12-05');
  });

  it('Add task on Upcoming defaults the due date to tomorrow', async () => {
    tasks = [];
    setup('upcoming');
    await userEvent.setup().click(screen.getByRole('button', { name: 'Add task' }));
    expect(screen.getByLabelText('Due date')).toHaveValue('2026-12-06');
  });

  it('tapping the circle completes the task', async () => {
    setup('today');
    await userEvent.setup().click(screen.getByRole('checkbox', { name: 'Buy milk' }));
    expect(toggle.mutate).toHaveBeenCalledWith(expect.objectContaining({ id: 'Buy milk' }));
  });

  it('ignores a second tap while a save is in flight', async () => {
    toggle.isPending = true;
    setup('today');
    await userEvent.setup().click(screen.getByRole('checkbox', { name: 'Buy milk' }));
    expect(toggle.mutate).not.toHaveBeenCalled();
  });

  it('shows the floating + button on mobile only', () => {
    setup('today');
    expect(screen.queryByRole('button', { name: 'New task' })).not.toBeInTheDocument();
    breakpoint = 'mobile';
    setup('today');
    expect(screen.getByRole('button', { name: 'New task' })).toBeInTheDocument();
  });
});
