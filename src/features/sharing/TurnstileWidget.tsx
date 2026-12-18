import { useEffect, useRef } from 'react';
import { loadTurnstile } from '@/lib/turnstile';

/** Cloudflare's test key that always passes; used when VITE_TURNSTILE_SITE_KEY isn't set (CI). */
const TEST_SITE_KEY = '1x00000000000000000000AA';

/**
 * Cloudflare Turnstile bot check. Mostly invisible: it only shows a challenge when unsure.
 * Each token works once; remount the widget (change its `key`) to get a new one.
 */
export function TurnstileWidget({
  onToken,
  onError,
  onExpire,
}: {
  onToken: (token: string) => void;
  /** The check or its script failed to load. */
  onError: () => void;
  /** The token got too old (about 5 minutes) before it was used. */
  onExpire?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // Latest callbacks, so the widget isn't re-rendered when the parent re-renders.
  const handlers = useRef({ onToken, onError, onExpire });
  useEffect(() => {
    handlers.current = { onToken, onError, onExpire };
  });

  useEffect(() => {
    let widgetId: string | null = null;
    let cancelled = false;

    loadTurnstile().then(
      (turnstile) => {
        if (cancelled || !ref.current) return;
        widgetId = turnstile.render(ref.current, {
          sitekey: import.meta.env.VITE_TURNSTILE_SITE_KEY || TEST_SITE_KEY,
          callback: (token) => handlers.current.onToken(token),
          'error-callback': () => handlers.current.onError(),
          'expired-callback': () => handlers.current.onExpire?.(),
          appearance: 'interaction-only',
          size: 'flexible',
        });
      },
      () => {
        if (!cancelled) handlers.current.onError();
      },
    );

    return () => {
      cancelled = true;
      if (widgetId !== null) window.turnstile?.remove(widgetId);
    };
  }, []);

  return <div ref={ref} />;
}
