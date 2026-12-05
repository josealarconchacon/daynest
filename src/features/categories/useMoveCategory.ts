import { useState } from 'react';
import { toast } from 'sonner';
import { categoryErrorMessage } from '@/lib/errors';
import { movedAnnouncement, planMove } from './order';
import { CategoryConflictError, useReorderCategories, type Category } from './useCategories';

export function useMoveCategory(workspaceId: string) {
  const reorder = useReorderCategories(workspaceId);
  const [announcement, setAnnouncement] = useState('');

  function move(list: readonly Category[], id: string, toIndex: number) {
    const category = list.find((c) => c.id === id);
    const updates = planMove(list, id, toIndex);
    if (!category || updates.length === 0) return;

    const index = Math.max(0, Math.min(toIndex, list.length - 1));
    setAnnouncement(movedAnnouncement(category.name, index, list.length));
    reorder.mutate(updates, {
      onError: (err) => {
        toast.error(
          err instanceof CategoryConflictError
            ? 'Someone else just changed this category. Try again.'
            : categoryErrorMessage(err, category.name),
        );
        setAnnouncement(`Couldn't move ${category.name}.`);
      },
    });
  }

  return { move, announcement };
}
