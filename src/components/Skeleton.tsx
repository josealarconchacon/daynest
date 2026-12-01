import { useEffect, useState } from 'react';

/** §3.4: skeleton rows appear only after 200 ms (none if data is faster). */
export function Skeleton({ rows = 4, delayMs = 200 }: { rows?: number; delayMs?: number }) {
  const [visible, setVisible] = useState(delayMs === 0);
  useEffect(() => {
    if (delayMs === 0) return;
    const t = window.setTimeout(() => setVisible(true), delayMs);
    return () => window.clearTimeout(t);
  }, [delayMs]);

  if (!visible) return null;
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-2">
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className="h-14 animate-shimmer rounded-md bg-[linear-gradient(90deg,var(--color-hover)_25%,var(--color-bg)_50%,var(--color-hover)_75%)] bg-[length:200%_100%]"
        />
      ))}
    </div>
  );
}
