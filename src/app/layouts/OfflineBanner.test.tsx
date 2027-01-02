import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OfflineBanner } from './OfflineBanner';

const onLine = vi.spyOn(navigator, 'onLine', 'get');
function go(online: boolean) {
  onLine.mockReturnValue(online);
  act(() => window.dispatchEvent(new Event(online ? 'online' : 'offline')));
}
afterEach(() => onLine.mockReturnValue(true));

describe('OfflineBanner', () => {
  it('shows while the connection is down and clears when it returns', () => {
    onLine.mockReturnValue(true);
    render(<OfflineBanner />);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();

    go(false);
    expect(screen.getByRole('status')).toHaveTextContent(
      "You're offline. Changes you make now won't be saved.",
    );

    go(true);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('shows right away when the app opens offline', () => {
    onLine.mockReturnValue(false);
    render(<OfflineBanner />);
    expect(screen.getByRole('status')).toHaveTextContent("You're offline.");
  });
});
