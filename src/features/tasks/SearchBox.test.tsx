import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';
import { SearchBox } from './SearchBox';

function Url() {
  return <output aria-label="url">{useLocation().search}</output>;
}

function setup({ url = '/w/ws1/today', compact = false } = {}) {
  render(
    <MemoryRouter initialEntries={[url]}>
      <SearchBox compact={compact} />
      <Url />
    </MemoryRouter>,
  );
  return userEvent.setup();
}

const url = () => screen.getByLabelText('url').textContent;

describe('SearchBox', () => {
  it('writes the text to ?q= once typing pauses, keeping other params', async () => {
    const user = setup({ url: '/w/ws1/today?priority=high' });
    await user.type(screen.getByRole('searchbox', { name: 'Search tasks' }), 'milk');
    await waitFor(() => expect(url()).toBe('?priority=high&q=milk'));
  });

  it('shows the search already in the URL', () => {
    setup({ url: '/w/ws1/today?q=milk' });
    expect(screen.getByRole('searchbox')).toHaveValue('milk');
  });

  it('Clear search removes q from the URL', async () => {
    const user = setup({ url: '/w/ws1/today?q=milk' });
    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(screen.getByRole('searchbox')).toHaveValue('');
    await waitFor(() => expect(url()).toBe(''));
  });

  it('Escape clears too', async () => {
    const user = setup({ url: '/w/ws1/today?q=milk' });
    await user.type(screen.getByRole('searchbox'), '{Escape}');
    await waitFor(() => expect(url()).toBe(''));
  });

  describe('compact (phones)', () => {
    it('starts as an icon that opens a focused search bar', async () => {
      const user = setup({ compact: true });
      expect(screen.queryByRole('searchbox')).toBeNull();
      await user.click(screen.getByRole('button', { name: 'Search tasks' }));
      expect(screen.getByRole('searchbox')).toHaveFocus();
    });

    it('closing goes back to the icon', async () => {
      const user = setup({ compact: true });
      await user.click(screen.getByRole('button', { name: 'Search tasks' }));
      await user.click(screen.getByRole('button', { name: 'Clear search' }));
      expect(screen.queryByRole('searchbox')).toBeNull();
    });

    it('stays open while the URL has a search', () => {
      setup({ url: '/w/ws1/today?q=milk', compact: true });
      expect(screen.getByRole('searchbox')).toHaveValue('milk');
    });
  });
});
