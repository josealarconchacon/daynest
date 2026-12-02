import { CATEGORY_ICONS } from './icons';

/**
 * Renders a category's icon by id (nothing for `null` or an unknown id). Mapping over the static
 * list, instead of looking a component up during render, keeps the React Compiler happy.
 */
export function CategoryIconGlyph({
  icon,
  className,
}: {
  icon: string | null;
  className?: string;
}) {
  return CATEGORY_ICONS.map(({ id, Icon }) =>
    id === icon ? <Icon key={id} aria-hidden className={className} /> : null,
  );
}
