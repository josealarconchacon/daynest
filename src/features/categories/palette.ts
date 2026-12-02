/**
 * Category colors. The database stores the id ('teal'), never the hex, so the palette can be
 * retuned later without a data migration. The ids must match the `categories.color` check
 * constraint in supabase/migrations/0002_tables.sql (palette.test.ts enforces this).
 */
export const CATEGORY_COLORS = [
  { id: 'slate', label: 'Slate', hex: '#64748B' },
  { id: 'red', label: 'Red', hex: '#DC2626' },
  { id: 'orange', label: 'Orange', hex: '#EA580C' },
  { id: 'amber', label: 'Amber', hex: '#CA8A04' },
  { id: 'green', label: 'Green', hex: '#16A34A' },
  { id: 'teal', label: 'Teal', hex: '#0D9488' },
  { id: 'blue', label: 'Blue', hex: '#2563EB' },
  { id: 'violet', label: 'Violet', hex: '#7C3AED' },
  { id: 'pink', label: 'Pink', hex: '#DB2777' },
] as const;

export type CategoryColor = (typeof CATEGORY_COLORS)[number]['id'];

export const CATEGORY_COLOR_IDS = CATEGORY_COLORS.map((c) => c.id) as [
  CategoryColor,
  ...CategoryColor[],
];

/** The database default. */
export const DEFAULT_CATEGORY_COLOR: CategoryColor = 'teal';

/** Hex for a stored color id; unknown ids (e.g. a palette change) fall back to slate. */
export function categoryHex(color: string): string {
  return CATEGORY_COLORS.find((c) => c.id === color)?.hex ?? CATEGORY_COLORS[0].hex;
}

/**
 * Pre-selects a color nobody uses yet, so a new category is easy to tell apart.
 * Once every color is taken, falls back to the default.
 */
export function suggestColor(usedColors: readonly string[]): CategoryColor {
  return CATEGORY_COLORS.find((c) => !usedColors.includes(c.id))?.id ?? DEFAULT_CATEGORY_COLOR;
}
