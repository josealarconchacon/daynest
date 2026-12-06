import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConflictDialog } from './ConflictDialog';
import { taskFormSchema, taskToForm } from './schema';
import type { Task } from './useTasks';

const categories = new Map([
  ['c1', 'Home'],
  ['c2', 'Work'],
]);
const latest = {
  id: 't1',
  title: 'Dentist',
  description: '',
  category_id: 'c1',
  priority: 'high',
  status: 'pending',
  due_date: '2026-12-06',
  due_time: '15:30:00',
  version: 4,
} as Task;

const mine = (patch: Partial<ReturnType<typeof taskToForm>>) =>
  taskFormSchema.parse({ ...taskToForm(latest), ...patch });

describe('ConflictDialog (§5.6)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 5, 12, 0));
  });
  afterEach(() => vi.useRealTimers());

  function setup(
    onSaveMine = vi.fn().mockResolvedValue(undefined),
    edits: Parameters<typeof mine>[0] = { title: 'Dentist at 4', priority: 'low' },
  ) {
    const onReviewLatest = vi.fn();
    render(
      <ConflictDialog
        latest={latest}
        mine={mine(edits)}
        categories={categories}
        onReviewLatest={onReviewLatest}
        onSaveMine={onSaveMine}
        onCancel={vi.fn()}
      />,
    );
    return { onReviewLatest, onSaveMine, user: userEvent.setup() };
  }

  it('lists only the fields that differ, as people read them', () => {
    setup(undefined, { categoryId: 'c2', dueTime: '' });
    const rows = screen.getAllByRole('row').slice(1); // skip the header row
    expect(rows.map((r) => r.textContent)).toEqual([
      'CategoryHomeWork',
      'DueTomorrow · 3:30 PMTomorrow',
    ]);
  });

  it('says so when both versions match', () => {
    setup(undefined, {});
    expect(screen.getByText('Their changes match yours.')).toBeInTheDocument();
  });

  it('shows both versions side by side', () => {
    setup();
    const priority = screen.getByRole('row', { name: /Priority/ });
    expect(priority).toHaveTextContent('High');
    expect(priority).toHaveTextContent('Low');
    expect(screen.getByRole('columnheader', { name: 'Latest saved' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Your version' })).toBeInTheDocument();
  });

  it('calls the matching handler for each button', async () => {
    const { onReviewLatest, onSaveMine, user } = setup();
    await user.click(screen.getByRole('button', { name: 'Review latest version' }));
    expect(onReviewLatest).toHaveBeenCalledOnce();
    await user.click(screen.getByRole('button', { name: 'Save my version' }));
    expect(onSaveMine).toHaveBeenCalledOnce();
  });

  it('disables both buttons while saving', async () => {
    const { user } = setup(vi.fn(() => new Promise<void>(() => {})));
    await user.click(screen.getByRole('button', { name: 'Save my version' }));
    expect(screen.getByRole('button', { name: /Save my version/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Review latest version' })).toBeDisabled();
  });
});
