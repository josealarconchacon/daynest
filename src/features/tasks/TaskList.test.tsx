import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TaskList } from './TaskList';
// REVIEW: importing from a test file re-runs its tests here. Move makeTask to src/test/factories.ts.
import { makeTask } from './TaskRow.test';

const TODAY = '2026-12-05';
const categories = new Map([['c1', { name: 'Home', color: 'green', icon: null }]]);
const empty = <p>Nothing due today</p>;

describe('TaskList (§3.4)', () => {
  it('renders one row per task, in the given order', () => {
    render(
      <TaskList
        tasks={[makeTask({ id: 'a', title: 'First' }), makeTask({ id: 'b', title: 'Second' })]}
        categories={categories}
        today={TODAY}
        empty={empty}
      />,
    );
    const items = screen.getAllByRole('listitem');
    expect(items.map((li) => li.textContent)).toEqual(['First', 'Second']);
  });

  it("looks up each row's category", () => {
    render(
      <TaskList
        tasks={[makeTask({ category_id: 'c1' })]}
        categories={categories}
        today={TODAY}
        empty={empty}
      />,
    );
    expect(screen.getByText('Home')).toBeInTheDocument();
  });

  it('shows the empty state when there are no tasks', () => {
    render(<TaskList tasks={[]} categories={categories} today={TODAY} empty={empty} />);
    expect(screen.getByText('Nothing due today')).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('shows a retry card when loading failed', async () => {
    const onRetry = vi.fn();
    render(
      <TaskList
        tasks={[]}
        categories={categories}
        today={TODAY}
        empty={empty}
        error
        onRetry={onRetry}
      />,
    );
    expect(screen.getByText("We couldn't load your tasks.")).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('passes the clicked task to the handlers', async () => {
    const onToggle = vi.fn();
    const task = makeTask({ title: 'Laundry' });
    render(
      <TaskList
        tasks={[task]}
        categories={categories}
        today={TODAY}
        empty={empty}
        onToggle={onToggle}
      />,
    );
    await userEvent.setup().click(screen.getByRole('checkbox', { name: 'Laundry' }));
    expect(onToggle).toHaveBeenCalledWith(task);
  });

  it('marks only the rows that are not saved yet', () => {
    const unsaved = new Map([
      ['b', { status: 'failed' as const, retry: vi.fn(), discard: vi.fn() }],
    ]);
    render(
      <TaskList
        tasks={[makeTask({ id: 'a', title: 'First' }), makeTask({ id: 'b', title: 'Second' })]}
        categories={categories}
        today={TODAY}
        empty={empty}
        onToggle={vi.fn()}
        unsaved={unsaved}
      />,
    );
    const [first, second] = screen.getAllByRole('listitem');
    expect(first).not.toHaveTextContent('Not saved');
    expect(second).toHaveTextContent('Not saved');
    // Only the saved row can be completed.
    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
  });
});
