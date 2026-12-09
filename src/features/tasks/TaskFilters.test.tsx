import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Priority, TaskSort } from './selectors';
import { TaskFilters } from './TaskFilters';

function setup(priority: Priority | null = null, sort: TaskSort | null = null) {
  const onPriorityChange = vi.fn();
  const onSortChange = vi.fn();
  render(
    <TaskFilters
      priority={priority}
      sort={sort}
      onPriorityChange={onPriorityChange}
      onSortChange={onSortChange}
    />,
  );
  return { onPriorityChange, onSortChange, user: userEvent.setup() };
}

describe('TaskFilters', () => {
  it('shows which priority is picked', () => {
    setup('high');
    expect(screen.getByRole('group', { name: 'Priority' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'High' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('picking a pill reports it; All means no filter', async () => {
    const { onPriorityChange, user } = setup('high');
    await user.click(screen.getByRole('button', { name: 'Low' }));
    expect(onPriorityChange).toHaveBeenLastCalledWith('low');
    await user.click(screen.getByRole('button', { name: 'All' }));
    expect(onPriorityChange).toHaveBeenLastCalledWith(null);
  });

  it('shows and reports the sort; Default order means no sort', async () => {
    const { onSortChange, user } = setup(null, 'due');
    const select = screen.getByLabelText('Sort');
    expect(select).toHaveValue('due');
    await user.selectOptions(select, 'Newest');
    expect(onSortChange).toHaveBeenLastCalledWith('newest');
    await user.selectOptions(select, 'Default order');
    expect(onSortChange).toHaveBeenLastCalledWith(null);
  });
});
