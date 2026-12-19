import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkspaceContext } from '@/app/providers/workspaceContext';
import type { UnsavedTask } from '@/features/tasks/useQuickAdd';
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
  useCreateCategory: () => ({}),
}));
// Toggle spy: tests check what the page sends, not the save itself.
const toggle = { mutate: vi.fn(), isPending: false };
vi.mock('@/features/tasks/useTaskMutations', () => ({
  useCreateTask: () => ({}),
  useToggleTask: () => toggle,
}));
vi.mock('@/lib/breakpoints', () => ({ useBreakpoint: () => breakpoint }));
// QuickAdd spy plus the rows it hasn't saved yet.
const quickAdd = { add: vi.fn(), unsaved: [] as UnsavedTask[] };
vi.mock('@/features/tasks/useQuickAdd', () => ({ useQuickAdd: () => quickAdd }));

const task = (title: string, patch: Partial<Task> = {}): Partial<Task> => ({
  id: title,
  title,
  description: '',
  category_id: null,
  due_date: null,
  due_time: null,
  priority: 'medium',
  status: 'pending',
  completed_at: null,
  created_at: '2026-12-01T10:00:00Z',
  ...patch,
});

/** `search` is the URL's query, e.g. '?priority=high'. */
function setup(view: Parameters<typeof TaskViewPage>[0]['view'], search = '', isOwner = true) {
  const page = () => (
    <MemoryRouter initialEntries={[`/w/ws1/${view}${search}`]}>
      <WorkspaceContext.Provider value={{ workspace: { id: 'ws1' } as MyWorkspace, isOwner }}>
        <TaskViewPage view={view} />
      </WorkspaceContext.Provider>
    </MemoryRouter>
  );
  const { rerender } = render(page());
  // Re-render after changing `tasks`
  return { rerender: () => rerender(page()) };
}

beforeEach(() => {
  // "Today" is Dec 5, 2026. Only Date is faked, so clicks still work.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 5, 12, 0));
  breakpoint = 'desktop';
  toggle.mutate.mockClear();
  toggle.isPending = false;
  quickAdd.add.mockClear();
  quickAdd.unsaved = [];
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

  it('a completed row keeps its place for 600 ms, then moves below open tasks', () => {
    // Fake timers too (the hold), with the same "today".
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(new Date(2026, 11, 5, 12, 0));
    tasks = [
      task('Buy milk', { due_date: '2026-12-05' }),
      task('Call mom', { due_date: '2026-12-05' }),
    ];
    const titles = () => screen.getAllByRole('listitem').map((li) => li.textContent);
    const { rerender } = setup('today');

    fireEvent.click(screen.getByRole('checkbox', { name: 'Buy milk' }));
    // The optimistic update lands: Buy milk is now completed.
    tasks = [
      task('Buy milk', {
        due_date: '2026-12-05',
        status: 'completed',
        completed_at: '2026-12-05T12:00:00Z',
      }),
      task('Call mom', { due_date: '2026-12-05' }),
    ];
    rerender();
    expect(titles()[0]).toContain('Buy milk');

    act(() => vi.advanceTimersByTime(600));
    expect(titles()[0]).toContain('Call mom');
  });

  it('shows the floating + button on mobile only', () => {
    setup('today');
    expect(screen.queryByRole('button', { name: 'New task' })).not.toBeInTheDocument();
    breakpoint = 'mobile';
    setup('today');
    expect(screen.getByRole('button', { name: 'New task' })).toBeInTheDocument();
  });

  describe('QuickAdd', () => {
    const draft = (title: string, status: UnsavedTask['status']): UnsavedTask => ({
      task: task(title, { due_date: '2026-12-05' }) as Task,
      status,
      retry: vi.fn(),
      discard: vi.fn(),
    });

    it('shows on Today only', () => {
      setup('upcoming');
      expect(screen.queryByRole('textbox', { name: 'Add a task' })).toBeNull();
      setup('today');
      expect(screen.getByRole('textbox', { name: 'Add a task' })).toBeInTheDocument();
    });

    it('Enter adds the task due today', async () => {
      setup('today');
      const user = userEvent.setup();
      await user.type(screen.getByRole('textbox', { name: 'Add a task' }), 'Water plants{Enter}');
      expect(quickAdd.add).toHaveBeenCalledWith('Water plants', '2026-12-05', null);
    });

    it('in a workspace shared with you, adds it to the first shared category', async () => {
      setup('today', '', false);
      const user = userEvent.setup();
      await user.type(screen.getByRole('textbox', { name: 'Add a task' }), 'Water plants{Enter}');
      expect(quickAdd.add).toHaveBeenCalledWith('Water plants', '2026-12-05', 'c1');
    });

    it('lists rows not saved yet, marked as such', () => {
      quickAdd.unsaved = [draft('Water plants', 'failed')];
      setup('today');
      expect(screen.getByText('Water plants').closest('li')).toHaveTextContent('Not saved');
      expect(screen.getAllByRole('listitem')).toHaveLength(2);
    });

    it('shows a row once when the list already has it', () => {
      quickAdd.unsaved = [draft('Buy milk', 'saving')];
      setup('today');
      expect(screen.getAllByText('Buy milk')).toHaveLength(1);
      expect(screen.queryByText('Saving…')).toBeNull();
    });
  });

  describe('priority filter and sort (§8.3.6)', () => {
    const titles = () => screen.getAllByRole('listitem').map((li) => li.textContent);

    beforeEach(() => {
      tasks = [
        task('Pay rent', { priority: 'high' }),
        task('Buy milk', { priority: 'low' }),
        task('Call mom', { priority: 'medium', created_at: '2026-12-02T10:00:00Z' }),
      ];
    });

    it('a priority pill narrows the list', async () => {
      setup('all');
      await userEvent.setup().click(screen.getByRole('button', { name: 'High' }));
      expect(titles()).toEqual([expect.stringContaining('Pay rent')]);
    });

    it('reads the filter and sort from the URL', () => {
      setup('all', '?sort=newest');
      expect(titles()[0]).toContain('Call mom');
      expect(screen.getByLabelText('Sort')).toHaveValue('newest');
    });

    it('explains when the filter leaves nothing', () => {
      tasks = [task('Pay rent', { priority: 'high' })];
      setup('all', '?priority=low');
      expect(screen.getByText('No low-priority tasks here')).toBeInTheDocument();
      expect(screen.getByText('Change the priority filter to see the rest.')).toBeInTheDocument();
      // The pills stay, so the filter can be changed back.
      expect(screen.getByRole('button', { name: 'All' })).toBeInTheDocument();
    });

    it('an empty view shows its own empty state, without filters', () => {
      tasks = [];
      setup('all', '?priority=low');
      expect(screen.getByText('No tasks yet')).toBeInTheDocument();
      expect(screen.queryByRole('group', { name: 'Priority' })).toBeNull();
    });
  });

  describe('Search (§8.3.6)', () => {
    it('lists tasks matching ?q= from every view, completed included', () => {
      tasks = [
        task('Buy milk', { due_date: '2026-12-05' }),
        task('Dentist', { description: 'bring the MILK voucher', due_date: '2026-12-20' }),
        task('Milk run', { status: 'completed', completed_at: '2026-12-01T09:00:00Z' }),
        task('Laundry'),
      ];
      setup('search', '?q=milk');
      expect(screen.getByRole('heading', { name: 'Search' })).toBeInTheDocument();
      expect(screen.getAllByRole('listitem')).toHaveLength(3);
      expect(screen.queryByText('Laundry')).toBeNull();
    });

    it('says when nothing matches', () => {
      setup('search', '?q=zebra');
      expect(screen.getByText('No matching tasks')).toBeInTheDocument();
      expect(screen.getByText('Try a different word.')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Add task' })).toBeNull();
    });

    it('the priority filter narrows the results too', () => {
      tasks = [task('Milk', { priority: 'high' }), task('More milk', { priority: 'low' })];
      setup('search', '?q=milk&priority=high');
      expect(screen.getAllByRole('listitem')).toHaveLength(1);
      expect(screen.getByText('Milk')).toBeInTheDocument();
    });
  });

  it('rolls over at local midnight (page left open)', () => {
    vi.useFakeTimers(); // timers too, so the midnight timeout can fire
    vi.setSystemTime(new Date(2026, 11, 5, 23, 59, 30));
    setup('today');
    expect(screen.getByText('Buy milk')).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(31_000));
    // Dec 6: Buy milk is now overdue, and Dentist is due today.
    expect(screen.queryByText('Buy milk')).toBeNull();
    expect(screen.getByText('Dentist')).toBeInTheDocument();
  });
});
