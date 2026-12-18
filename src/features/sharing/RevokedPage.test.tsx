import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { NotFoundPage } from '@/app/NotFoundPage';
import { RevokedPage } from './RevokedPage';

const renderAt = (page: React.ReactNode) => render(<MemoryRouter>{page}</MemoryRouter>);

describe('RevokedPage', () => {
  it('says the link stopped working and offers Sign in', () => {
    renderAt(<RevokedPage />);
    expect(screen.getByRole('heading', { name: 'This link no longer works' })).toBeInTheDocument();
    expect(screen.getByText('Ask them to send you a new one.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/signin');
  });
});

describe('NotFoundPage', () => {
  it('keeps its copy on the shared layout', () => {
    renderAt(<NotFoundPage />);
    expect(screen.getByRole('heading', { name: "We can't find that page." })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go home' })).toHaveAttribute('href', '/');
  });
});
