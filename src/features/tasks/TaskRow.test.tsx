import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TaskRow } from './TaskRow';
import type { Task } from './useTasks';

const TODAY = '2026-12-05';

export function makeTask(patch: Partial<Task> = {}): Task {
  return {
    id: 't1',
    workspace_id: 'ws1',
    category_id: null,
    title: 'Buy milk',
    description: '',
    due_date: null,
    due_time: null,
    priority: 'medium',
    status: 'pending',
    completed_at: null,
    version: 1,
    created_by: null,
    updated_by: null,
    created_at: '2026-12-01T10:00:00Z',
    updated_at: '2026-12-01T10:00:00Z',
    ...patch,
  };
}

describe('TaskRow (§4.4)', () => {
  it('shows the due date, category and a non-medium priority', () => {
    render(
      <TaskRow
        task={makeTask({
          due_date: TODAY,
          due_time: '15:30:00',
          priority: 'high',
          category_id: 'c1',
        })}
        category={{ name: 'Home', color: 'green', icon: null }}
        today={TODAY}
      />,
    );
    expect(screen.getByText('Today · 3:30 PM')).toBeInTheDocument();
    expect(screen.getByText('Home')).toBeInTheDocument();
    expect(screen.getByText('High')).toBeInTheDocument();
  });

  it('hides the medium priority pill (the default)', () => {
    render(<TaskRow task={makeTask()} today={TODAY} />);
    expect(screen.queryByText('Medium')).not.toBeInTheDocument();
  });

  it('marks overdue dates in red', () => {
    render(<TaskRow task={makeTask({ due_date: '2026-12-04' })} today={TODAY} />);
    expect(screen.getByText('Yesterday')).toHaveClass('text-danger');
  });

  it('does not mark a completed task as overdue', () => {
    render(
      <TaskRow
        task={makeTask({
          due_date: '2026-12-04',
          status: 'completed',
          completed_at: '2026-12-04T09:00:00Z',
        })}
        today={TODAY}
      />,
    );
    expect(screen.getByText('Yesterday')).not.toHaveClass('text-danger');
    expect(screen.getByText('Buy milk')).toHaveClass('line-through');
  });

  it('shows "In progress" for tasks in progress', () => {
    render(<TaskRow task={makeTask({ status: 'in_progress' })} today={TODAY} />);
    expect(screen.getByText('In progress')).toBeInTheDocument();
  });

  it('is display-only without handlers', () => {
    render(<TaskRow task={makeTask()} today={TODAY} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('exposes the circle as a checkbox and the title as a button when handlers are given', async () => {
    const onToggle = vi.fn();
    const onOpen = vi.fn();
    render(
      <TaskRow
        task={makeTask({ status: 'completed', completed_at: '2026-12-05T09:00:00Z' })}
        today={TODAY}
        onToggle={onToggle}
        onOpen={onOpen}
      />,
    );
    const user = userEvent.setup();
    const checkbox = screen.getByRole('checkbox', { name: 'Buy milk' });
    expect(checkbox).toHaveAttribute('aria-checked', 'true');
    await user.click(checkbox);
    expect(onToggle).toHaveBeenCalledOnce();
    await user.click(screen.getByRole('button', { name: /Buy milk/ }));
    expect(onOpen).toHaveBeenCalledOnce();
  });
});
