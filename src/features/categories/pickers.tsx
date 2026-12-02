import { Check, Ban } from 'lucide-react';
import { cn } from '@/lib/cn';
import { CATEGORY_ICONS, type CategoryIcon } from './icons';
import { CATEGORY_COLORS, type CategoryColor } from './palette';

/**
 * Native radio inputs (visually hidden) give us radio-group semantics for free: one tab stop,
 * arrow keys to move, Space to select, and screen readers announce "Teal, radio, 6 of 9".
 */
// `peer-*` only reaches the input's direct sibling, so the focus ring goes on the wrapper.
const focusRing =
  'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent';

export function ColorPicker({
  value,
  onChange,
  disabled,
}: {
  value: CategoryColor;
  onChange: (color: CategoryColor) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset disabled={disabled} className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">Color</legend>
      <div className="flex flex-wrap gap-2">
        {CATEGORY_COLORS.map((c) => {
          const selected = c.id === value;
          return (
            <label key={c.id} className="relative">
              <input
                type="radio"
                name="category-color"
                value={c.id}
                checked={selected}
                onChange={() => onChange(c.id)}
                aria-label={c.label}
                className="peer sr-only"
              />
              {/* 44 px touch target around a 28 px swatch (§2.4). */}
              <span
                className={cn(
                  'grid size-11 cursor-pointer place-items-center rounded-full md:size-9',
                  focusRing,
                )}
              >
                <span
                  className={cn(
                    'grid size-7 place-items-center rounded-full',
                    selected && 'ring-2 ring-text ring-offset-2 ring-offset-surface',
                  )}
                  style={{ backgroundColor: c.hex }}
                >
                  {selected ? <Check aria-hidden className="size-4 text-white" /> : null}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function IconPicker({
  value,
  onChange,
  disabled,
}: {
  value: CategoryIcon | null;
  onChange: (icon: CategoryIcon | null) => void;
  disabled?: boolean;
}) {
  const options = [
    { id: null, label: 'No icon', Icon: Ban },
    ...CATEGORY_ICONS.map(({ id, label, Icon }) => ({ id, label, Icon })),
  ];
  return (
    <fieldset disabled={disabled} className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">
        Icon <span className="font-normal text-muted">(optional)</span>
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map(({ id, label, Icon }) => {
          const selected = id === value;
          return (
            <label key={id ?? 'none'} className="relative">
              <input
                type="radio"
                name="category-icon"
                value={id ?? ''}
                checked={selected}
                onChange={() => onChange(id)}
                aria-label={label}
                className="peer sr-only"
              />
              <span
                title={label}
                className={cn(
                  'grid size-11 cursor-pointer place-items-center rounded-md border transition-colors md:size-10',
                  focusRing,
                  selected
                    ? 'border-accent bg-accent-soft text-accent-ink'
                    : 'border-border-strong text-text-2 hover:bg-hover',
                )}
              >
                <Icon aria-hidden className="size-[18px]" />
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
