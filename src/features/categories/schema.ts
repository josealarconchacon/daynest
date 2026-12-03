import { z } from 'zod';
import { CATEGORY_COLOR_IDS } from './palette';
import { CATEGORY_ICON_IDS } from './icons';

/** Category form rules. Limits mirror the database check constraints in 0002_tables.sql. */
export const categoryFormSchema = z.object({
  name: z.string().trim().min(1, 'Enter a category name.').max(40, 'Use 40 characters or fewer.'),
  description: z.string().trim().max(200, 'Use 200 characters or fewer.'),
  color: z.enum(CATEGORY_COLOR_IDS),
  icon: z.enum(CATEGORY_ICON_IDS).nullable(),
});

export type CategoryFormValues = z.input<typeof categoryFormSchema>;
export type CategoryInput = z.output<typeof categoryFormSchema>;

/**
 * Same comparison as the database's unique index `lower(btrim(name))`: case-insensitive and
 * ignoring surrounding spaces, so "Home" and " home " are duplicates.
 */
export function normalizeCategoryName(name: string): string {
  return name.trim().toLowerCase();
}

/** The existing category whose name clashes with `name`, ignoring the one being edited. */
export function findDuplicateName<T extends { id: string; name: string }>(
  name: string,
  categories: readonly T[],
  exceptId?: string,
): T | undefined {
  const wanted = normalizeCategoryName(name);
  return categories.find((c) => c.id !== exceptId && normalizeCategoryName(c.name) === wanted);
}

/** True when saving `next` over `current` would change nothing (so no request is needed). */
export function isSameCategory(current: CategoryInput, next: CategoryInput): boolean {
  return (
    current.name === next.name &&
    current.description === next.description &&
    current.color === next.color &&
    current.icon === next.icon
  );
}
