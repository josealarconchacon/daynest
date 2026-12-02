import { createContext, useContext } from 'react';

/**
 * Lets any screen (sidebar +, dashboard card, Manage categories) open the category dialogs,
 * which are rendered once by <CategoryDialogsProvider>. 2b adds openEdit, 2c openDelete.
 */
export interface CategoryDialogsValue {
  openCreate(): void;
}

export const CategoryDialogsContext = createContext<CategoryDialogsValue | null>(null);

export function useCategoryDialogs(): CategoryDialogsValue {
  const ctx = useContext(CategoryDialogsContext);
  if (!ctx) throw new Error('useCategoryDialogs must be used inside <CategoryDialogsProvider>');
  return ctx;
}
