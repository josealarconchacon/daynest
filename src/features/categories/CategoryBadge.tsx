import { cn } from '@/lib/cn';
import { CategoryIconGlyph } from './CategoryIconGlyph';
import { categoryHex } from './palette';

/** The category's color square, with its icon inside when it has one. Decorative. */
export function CategoryBadge({
  color,
  icon,
  size = 'md',
}: {
  color: string;
  icon: string | null;
  size?: 'sm' | 'md' | 'lg';
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-grid shrink-0 place-items-center text-white',
        size === 'sm' && 'size-2.5 rounded-[3px]',
        size === 'md' && 'size-6 rounded-[6px]',
        size === 'lg' && 'size-10 rounded-md',
      )}
      style={{ backgroundColor: categoryHex(color) }}
    >
      {size !== 'sm' ? (
        <CategoryIconGlyph icon={icon} className={size === 'lg' ? 'size-5' : 'size-3.5'} />
      ) : null}
    </span>
  );
}
