import { render, screen } from '@testing-library/react';
import { EmptyState } from './EmptyState';

describe('EmptyState', () => {
  it('renders exact copy and optional action', () => {
    render(
      <EmptyState
        icon={<span />}
        title="Nothing due today"
        body="Enjoy the open space, or add something for later today."
        action={<button>Add task</button>}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Nothing due today' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add task' })).toBeInTheDocument();
  });
});
