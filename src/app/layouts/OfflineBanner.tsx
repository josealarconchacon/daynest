import { WifiOff } from 'lucide-react';
import { useOnline } from '@/lib/useOnline';

export function OfflineBanner() {
  const online = useOnline();
  return (
    <div role="status">
      {online ? null : (
        <p className="flex items-center gap-3 border-b border-warning-border bg-warning-bg px-4 py-2 text-sm text-warning-ink lg:px-6">
          <WifiOff aria-hidden className="size-4 shrink-0" />
          You&apos;re offline. Changes you make now won&apos;t be saved.
        </p>
      )}
    </div>
  );
}
