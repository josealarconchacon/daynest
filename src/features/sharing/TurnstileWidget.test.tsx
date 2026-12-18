import { render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Turnstile } from '@/lib/turnstile';
import { TurnstileWidget } from './TurnstileWidget';

type Options = Parameters<Turnstile['render']>[1];
let options: Options | undefined;
const api: Turnstile = {
  render: vi.fn((_el: HTMLElement, o: Options) => {
    options = o;
    return 'widget-1';
  }),
  remove: vi.fn(),
};
let load: () => Promise<Turnstile>;
vi.mock('@/lib/turnstile', () => ({ loadTurnstile: () => load() }));

function setup() {
  const props = { onToken: vi.fn(), onError: vi.fn(), onExpire: vi.fn() };
  const view = render(<TurnstileWidget {...props} />);
  return { ...props, ...view };
}

beforeEach(() => {
  options = undefined;
  vi.mocked(api.render).mockClear();
  vi.mocked(api.remove).mockClear();
  window.turnstile = api;
  load = () => Promise.resolve(api);
  vi.stubEnv('VITE_TURNSTILE_SITE_KEY', 'site-key-1');
});
afterEach(() => {
  delete window.turnstile;
  vi.unstubAllEnvs();
});

describe('TurnstileWidget', () => {
  it('renders the check with the site key, mostly invisible', async () => {
    setup();
    await waitFor(() => expect(api.render).toHaveBeenCalledTimes(1));
    expect(options).toMatchObject({ sitekey: 'site-key-1', appearance: 'interaction-only' });
  });

  it('falls back to Cloudflare’s always-pass test key when no key is set', async () => {
    vi.stubEnv('VITE_TURNSTILE_SITE_KEY', '');
    setup();
    await waitFor(() => expect(options?.sitekey).toBe('1x00000000000000000000AA'));
  });

  it('passes on the token, errors and expiry', async () => {
    const { onToken, onError, onExpire } = setup();
    await waitFor(() => expect(options).toBeDefined());
    options?.callback('tok-123');
    options?.['error-callback']();
    options?.['expired-callback']();
    expect(onToken).toHaveBeenCalledWith('tok-123');
    expect(onError).toHaveBeenCalled();
    expect(onExpire).toHaveBeenCalled();
  });

  it('reports an error when the script can’t load', async () => {
    load = () => Promise.reject(new Error('turnstile_load_failed'));
    const { onError } = setup();
    await waitFor(() => expect(onError).toHaveBeenCalled());
    expect(api.render).not.toHaveBeenCalled();
  });

  it('removes the check when it goes away', async () => {
    const { unmount } = setup();
    await waitFor(() => expect(api.render).toHaveBeenCalled());
    unmount();
    expect(api.remove).toHaveBeenCalledWith('widget-1');
  });
});
