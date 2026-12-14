import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';
import { StatCards } from './StatCards';
import type { DashboardStats } from './stats';

function setup(stats: DashboardStats) {
  render(
    <MemoryRouter initialEntries={['/w/ws1']}>
      <Routes>
        <Route path="/w/:workspaceId" element={<StatCards stats={stats} />} />
      </Routes>
    </MemoryRouter>,
  );
}

const card = (label: string) => screen.getByRole('link', { name: new RegExp(`^${label}`) });

describe('StatCards', () => {
  it('shows each number, linking to its list', () => {
    setup({ dueToday: 2, pending: 5, completed: 7, overdue: 1 });
    expect(card('Due today')).toHaveTextContent('2');
    expect(card('Due today')).toHaveAttribute('href', '/w/ws1/today');
    expect(card('Pending')).toHaveTextContent('5');
    expect(card('Pending')).toHaveAttribute('href', '/w/ws1/all');
    expect(card('Completed')).toHaveTextContent('7');
    expect(card('Completed')).toHaveAttribute('href', '/w/ws1/completed');
    expect(card('Overdue')).toHaveTextContent('1');
    expect(card('Overdue')).toHaveAttribute('href', '/w/ws1/overdue');
  });

  it('marks Overdue red only when something is late', () => {
    setup({ dueToday: 0, pending: 0, completed: 0, overdue: 3 });
    expect(screen.getByText('3')).toHaveClass('text-danger');
  });

  it('keeps Overdue plain at zero', () => {
    setup({ dueToday: 1, pending: 1, completed: 0, overdue: 0 });
    expect(card('Overdue').querySelector('.text-danger')).toBeNull();
  });
});
