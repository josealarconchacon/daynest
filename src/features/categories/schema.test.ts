import { describe, expect, it } from 'vitest';
import { nextPosition, sortCategories } from './order';
import { categoryFormSchema, findDuplicateName } from './schema';

const valid = { name: 'Home', description: '', color: 'teal', icon: null } as const;

describe('categoryFormSchema (§8.3.7)', () => {
  it('trims the name and description', () => {
    const r = categoryFormSchema.parse({ ...valid, name: '  Home  ', description: ' Chores ' });
    expect(r).toMatchObject({ name: 'Home', description: 'Chores' });
  });

  it.each([
    [{ name: '   ' }, 'Enter a category name.'],
    [{ name: 'x'.repeat(41) }, 'Use 40 characters or fewer.'],
    [{ description: 'x'.repeat(201) }, 'Use 200 characters or fewer.'],
  ])('rejects %o', (patch, message) => {
    const r = categoryFormSchema.safeParse({ ...valid, ...patch });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe(message);
  });

  it('only accepts palette colors and listed icons', () => {
    expect(categoryFormSchema.safeParse({ ...valid, color: 'neon' }).success).toBe(false);
    expect(categoryFormSchema.safeParse({ ...valid, icon: 'rocket' }).success).toBe(false);
    expect(categoryFormSchema.safeParse({ ...valid, icon: 'dumbbell' }).success).toBe(true);
  });
});

describe('findDuplicateName', () => {
  const categories = [
    { id: '1', name: 'Home' },
    { id: '2', name: 'Work' },
  ];

  it('matches case-insensitively, ignoring surrounding spaces (like the DB index)', () => {
    expect(findDuplicateName('  home ', categories)?.id).toBe('1');
    expect(findDuplicateName('WORK', categories)?.id).toBe('2');
    expect(findDuplicateName('Homework', categories)).toBeUndefined();
  });

  it('ignores the category being edited', () => {
    expect(findDuplicateName('Home', categories, '1')).toBeUndefined();
  });
});

describe('order', () => {
  const at = (position: number, created_at: string) => ({ position, created_at });

  it('appends 1024 after the last position', () => {
    expect(nextPosition([])).toBe(1024);
    expect(nextPosition([at(1024, 'a'), at(3072, 'b'), at(2048, 'c')])).toBe(4096);
  });

  it('sorts by position, then creation time for ties', () => {
    const sorted = sortCategories([
      at(2048, '2026-12-02T10:00:00Z'),
      at(1024, '2026-12-02T12:00:00Z'),
      at(1024, '2026-12-02T09:00:00Z'),
    ]);
    expect(sorted.map((c) => c.created_at)).toEqual([
      '2026-12-02T09:00:00Z',
      '2026-12-02T12:00:00Z',
      '2026-12-02T10:00:00Z',
    ]);
  });
});
