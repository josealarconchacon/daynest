import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import type { Task } from '@/features/tasks/useTasks';
import { TaskCard } from './TaskCard';

const task = (title: string): Task =>
  ({
    id: title,
    title,
    category_id: null,
    due_date: null,
    due_time: null,
    priority: 'medium',
    status: 'pending',
    completed_at: null,
  }) as Task;

function setup(tasks: Task[], seeAll?: string) {
  const onOpen = vi.fn();
  render(
    <MemoryRouter initialEntries={['/w/ws1']}>
      <Routes>
        <Route
          path="/w/:workspaceId"
          element={
            <TaskCard
              title="Upcoming"
              tasks={tasks}
              categories={new Map()}
              today="2026-12-05"
              empty="Nothing coming up"
              seeAll={seeAll}
              onOpen={onOpen}
            />
          }
        />
      </Routes>
    </MemoryRouter>,
  );
  return { onOpen };
}

describe('TaskCard', () => {
  it('lists the tasks under its title; tapping one opens it', async () => {
    const milk = task('Buy milk');
    const { onOpen } = setup([milk, task('Dentist')]);
    const card = screen.getByRole('region', { name: 'Upcoming' });
    expect(within(card).getAllByRole('listitem')).toHaveLength(2);
    await userEvent.click(within(card).getByRole('button', { name: /Buy milk/ }));
    expect(onOpen).toHaveBeenCalledWith(milk);
  });

  it('shows its empty text when there are no tasks', () => {
    setup([]);
    expect(screen.getByText('Nothing coming up')).toBeInTheDocument();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('links to the full list only when given one', () => {
    setup([], 'upcoming');
    expect(screen.getByRole('link', { name: 'See all upcoming' })).toHaveAttribute(
      'href',
      '/w/ws1/upcoming',
    );
  });

  it('has no See all link without a path', () => {
    setup([]);
    expect(screen.queryByRole('link')).toBeNull();
  });
});
