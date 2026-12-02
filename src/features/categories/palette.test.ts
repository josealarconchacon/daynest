import { describe, expect, it } from 'vitest';
import { CATEGORY_ICON_IDS } from './icons';
import { CATEGORY_COLOR_IDS, categoryHex, suggestColor } from './palette';
// Vite's ?raw import loads the file as a string, no Node APIs needed.
import tablesSql from '../../../supabase/migrations/0002_tables.sql?raw';

/** The `... check (<column> in ('a','b',...))` list from the migration that created the table. */
function checkConstraintValues(column: 'color' | 'icon'): string[] {
  const match = tablesSql.match(new RegExp(`check \\(${column} in \\(([^)]*)\\)\\)`));
  if (!match?.[1]) throw new Error(`No check constraint found for categories.${column}`);
  return [...match[1].matchAll(/'([^']+)'/g)].map((m) => m[1] ?? '');
}

describe('palette and icons match the database', () => {
  it('colors equal the categories.color check constraint', () => {
    expect([...CATEGORY_COLOR_IDS].sort()).toEqual(checkConstraintValues('color').sort());
  });

  it('icons equal the categories.icon check constraint', () => {
    expect([...CATEGORY_ICON_IDS].sort()).toEqual(checkConstraintValues('icon').sort());
  });
});

describe('suggestColor', () => {
  it('picks the first color nobody uses yet', () => {
    expect(suggestColor([])).toBe('slate');
    expect(suggestColor(['slate', 'red'])).toBe('orange');
  });

  it('falls back to teal when every color is taken', () => {
    expect(suggestColor([...CATEGORY_COLOR_IDS])).toBe('teal');
  });
});

describe('categoryHex', () => {
  it('maps ids to hex and tolerates unknown ids', () => {
    expect(categoryHex('teal')).toBe('#0D9488');
    expect(categoryHex('retired-color')).toBe('#64748B');
  });
});
