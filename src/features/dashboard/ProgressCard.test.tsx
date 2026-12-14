import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProgressCard } from './ProgressCard';

describe('ProgressCard', () => {
  it('shows done of total as a bar', () => {
    render(<ProgressCard progress={{ done: 1, total: 3, percent: 33 }} />);
    const bar = screen.getByRole('progressbar', { name: "Today's progress" });
    expect(bar).toHaveAttribute('aria-valuenow', '33');
    expect(screen.getByText('33%')).toBeInTheDocument();
    expect(screen.getByText('1 of 3 done')).toBeInTheDocument();
  });

  it('says "Nothing due today" with no bar when nothing is due', () => {
    render(<ProgressCard progress={{ done: 0, total: 0, percent: 0 }} />);
    expect(screen.getByText('Nothing due today')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });
});
