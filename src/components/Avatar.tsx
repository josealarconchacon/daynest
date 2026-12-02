import { cn } from '@/lib/cn';
import { initials } from '@/lib/initials';

/** Initials avatar. Guests use the violet guest color (§4.1). */
export function Avatar({
  name,
  guest = false,
  size = 32,
  className,
}: {
  name: string;
  guest?: boolean;
  size?: 24 | 32 | 36;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-grid shrink-0 place-items-center rounded-full font-semibold text-white select-none',
        guest ? 'bg-guest' : 'bg-accent',
        size === 24 ? 'size-6 text-[10px]' : size === 32 ? 'size-8 text-xs' : 'size-9 text-[13px]',
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
