import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Task } from '@/features/tasks/useTasks';
import { DayPanel } from './DayPanel';

// Stand-in that shows which due date the new task would get.
vi.mock('@/features/tasks/NewTaskButton', () => ({
  NewTaskButton: ({ label, defaults }: { label: string; defaults: { dueDate: string } }) => (
    <button type="button" data-due={defaults.dueDate}>
      {label}
    </button>
  ),
}));

const task = (title: string): Task =>
  ({
    id: title,
    title,
    category_id: null,
    due_date: '2026-12-21',
    due_time: null,
    priority: 'medium',
    status: 'pending',
    completed_at: null,
  }) as Task;

function setup(date: string, tasks: Task[] = []) {
  const onOpen = vi.fn();
  const onToggle = vi.fn();
  render(
    <DayPanel
      date={date}
      today="2026-12-15"
      tasks={tasks}
      categories={new Map()}
      onOpen={onOpen}
      onToggle={onToggle}
    />,
  );
  return { onOpen, onToggle };
}

describe('DayPanel', () => {
  it('is titled with the full date', () => {
    setup('2026-12-21');
    expect(screen.getByRole('region', { name: 'Monday, December 21' })).toBeInTheDocument();
    expect(screen.queryByText('Today')).toBeNull();
  });

  it('says Today or Tomorrow above the date when it is', () => {
    setup('2026-12-16');
    expect(screen.getByText('Tomorrow')).toBeInTheDocument();
  });

  it('an empty day offers "Add task on this day", due that day', () => {
    setup('2026-12-21');
    expect(screen.getByText('Nothing due on this day.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add task on this day' })).toHaveAttribute(
      'data-due',
      '2026-12-21',
    );
  });

  it('lists the day’s tasks; tap to open, circle to complete', async () => {
    const milk = task('Buy milk');
    const { onOpen, onToggle } = setup('2026-12-21', [milk, task('Dentist')]);
    const panel = screen.getByRole('region', { name: 'Monday, December 21' });
    expect(within(panel).getAllByRole('listitem')).toHaveLength(2);

    await userEvent.click(within(panel).getByRole('button', { name: /Buy milk/ }));
    expect(onOpen).toHaveBeenCalledWith(milk);
    await userEvent.click(within(panel).getByRole('checkbox', { name: 'Buy milk' }));
    expect(onToggle).toHaveBeenCalledWith(milk);

    expect(screen.getByRole('button', { name: 'Add task' })).toHaveAttribute(
      'data-due',
      '2026-12-21',
    );
  });
});
