import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkspaceContext } from '@/app/providers/workspaceContext';
import type { Task } from '@/features/tasks/useTasks';
import type { MyWorkspace } from '@/features/workspace/useMyWorkspaces';
import { CategoryDialogsContext } from './categoryDialogsContext';
import { CategoryPage } from './CategoryPage';

let tasks: Partial<Task>[] = [];

vi.mock('./useCategories', () => ({
  useCategories: () => ({
    data: [
      { id: 'c1', name: 'Home', color: 'green', icon: null, description: '' },
      { id: 'c2', name: 'Work', color: 'blue', icon: null, description: '' },
    ],
    isPending: false,
    isError: false,
  }),
  useCreateCategory: () => ({}),
}));

vi.mock('@/features/tasks/useTasks', () => ({
  useTasks: () => ({ data: tasks, isPending: false, isError: false, refetch: vi.fn() }),
}));

const toggle = { mutate: vi.fn(), isPending: false };

vi.mock('@/features/tasks/useTaskMutations', () => ({
  useCreateTask: () => ({}),
  useToggleTask: () => toggle,
}));

const task = (
  title: string,
  categoryId: string | null,
  patch: Partial<Task> = {},
): Partial<Task> => ({
  id: title,
  title,
  category_id: categoryId,
  due_date: null,
  due_time: null,
  priority: 'medium',
  status: 'pending',
  completed_at: null,
  created_at: '2026-12-01T10:00:00Z',
  ...patch,
});

function setup(path = '/w/ws1/c/c1', isOwner = true) {
  const dialogs = { openCreate: vi.fn(), openEdit: vi.fn(), openDelete: vi.fn() };

  const router = createMemoryRouter(
    [
      { path: '/w/:workspaceId/c/:categoryId', element: <CategoryPage /> },
      { path: '/w/:workspaceId/categories', element: <p>Manage categories</p> },
    ],
    { initialEntries: [path] },
  );

  render(
    <WorkspaceContext.Provider value={{ workspace: { id: 'ws1' } as MyWorkspace, isOwner }}>
      <CategoryDialogsContext.Provider value={dialogs}>
        <RouterProvider router={router} />
      </CategoryDialogsContext.Provider>
    </WorkspaceContext.Provider>,
  );
}

beforeEach(() => {
  toggle.mutate.mockReset();
  toggle.isPending = false;

  tasks = [
    task('Laundry', 'c1'),
    task('Dishes', 'c1'),
    task('Report', 'c2'),
    task('Call mom', null),
  ];
});

afterEach(() => vi.useRealTimers());

describe('CategoryPage', () => {
  it("lists only this category's tasks", () => {
    setup();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.getByText('Laundry')).toBeInTheDocument();
    expect(screen.queryByText('Report')).not.toBeInTheDocument();
    expect(screen.queryByText('Call mom')).not.toBeInTheDocument();
  });

  it('shows the empty state with Add task, pre-selecting this category', async () => {
    tasks = [];
    setup();
    expect(screen.getByText('No tasks in Home')).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Add task' }));
    expect(screen.getByLabelText('Category')).toHaveValue('c1');
  });

  it('tapping the circle completes the task', async () => {
    setup();
    await userEvent.setup().click(screen.getByRole('checkbox', { name: 'Laundry' }));
    expect(toggle.mutate).toHaveBeenCalledWith(expect.objectContaining({ id: 'Laundry' }));
  });

  it('a priority pill narrows the list', async () => {
    tasks = [task('Laundry', 'c1', { priority: 'high' }), task('Dishes', 'c1')];
    setup();
    await userEvent.setup().click(screen.getByRole('button', { name: 'High' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
    expect(screen.getByText('Laundry')).toBeInTheDocument();
  });

  it('reads the sort from the URL', () => {
    tasks = [task('Laundry', 'c1'), task('Dishes', 'c1', { created_at: '2026-12-02T10:00:00Z' })];
    setup('/w/ws1/c/c1?sort=newest');
    expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('Dishes');
  });

  it('explains when the filter leaves nothing, keeping the pills', () => {
    setup('/w/ws1/c/c1?priority=high');
    expect(screen.getByText('No high-priority tasks here')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'All' })).toBeInTheDocument();
  });

  it('sends an unknown category to Manage categories', async () => {
    setup('/w/ws1/c/deleted');
    expect(await screen.findByText('Manage categories')).toBeInTheDocument();
  });

  it('marks a task overdue once midnight passes (page left open)', () => {
    vi.useFakeTimers(); // timers too, so the midnight timeout can fire
    vi.setSystemTime(new Date(2026, 11, 5, 23, 59, 30));
    tasks = [task('Laundry', 'c1', { due_date: '2026-12-05' })];
    setup();
    expect(screen.getByText('Today')).not.toHaveClass('text-danger');

    act(() => vi.advanceTimersByTime(31_000));
    expect(screen.getByText('Yesterday')).toHaveClass('text-danger');
  });

  it('the owner can edit or delete the category', () => {
    setup();
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete category' })).toBeInTheDocument();
  });

  it('in a workspace shared with you: tasks yes, but no Edit or Delete for the category', () => {
    setup('/w/ws1/c/c1', false);
    expect(screen.getByRole('heading', { name: 'Home' })).toBeInTheDocument();
    expect(screen.getByText('Laundry')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Delete category' })).toBeNull();
  });
});
