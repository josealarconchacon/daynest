import { afterEach, describe, expect, it } from 'vitest';
import { loadTurnstile, resetTurnstileLoader, TURNSTILE_SRC, type Turnstile } from './turnstile';

const scripts = () =>
  [...document.head.querySelectorAll('script')].filter((s) => s.src === TURNSTILE_SRC);
const fakeApi = { render: () => 'w1', remove: () => undefined } as Turnstile;

afterEach(() => {
  scripts().forEach((s) => s.remove());
  delete window.turnstile;
  resetTurnstileLoader();
});

describe('loadTurnstile', () => {
  it('adds the script once and resolves the API when it loads', async () => {
    const first = loadTurnstile();
    const second = loadTurnstile();
    expect(scripts()).toHaveLength(1);

    window.turnstile = fakeApi;
    scripts()[0]?.dispatchEvent(new Event('load'));
    await expect(first).resolves.toBe(fakeApi);
    await expect(second).resolves.toBe(fakeApi);
  });

  it('uses the API straight away if it is already there', async () => {
    window.turnstile = fakeApi;
    await expect(loadTurnstile()).resolves.toBe(fakeApi);
    expect(scripts()).toHaveLength(0);
  });

  it('rejects when the script fails, and a later call tries again', async () => {
    const attempt = loadTurnstile();
    scripts()[0]?.dispatchEvent(new Event('error'));
    await expect(attempt).rejects.toThrow('turnstile_load_failed');
    expect(scripts()).toHaveLength(0);

    void loadTurnstile();
    expect(scripts()).toHaveLength(1);
  });
});
