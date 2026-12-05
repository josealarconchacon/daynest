import { createContext, useContext } from 'react';

export interface CategoryDialogsValue {
  openCreate(): void;
  openEdit(categoryId: string): void;
  openDelete(categoryId: string): void;
}

export const CategoryDialogsContext = createContext<CategoryDialogsValue | null>(null);

export function useCategoryDialogs(): CategoryDialogsValue {
  const ctx = useContext(CategoryDialogsContext);
  if (!ctx) throw new Error('useCategoryDialogs must be used inside <CategoryDialogsProvider>');
  return ctx;
}
