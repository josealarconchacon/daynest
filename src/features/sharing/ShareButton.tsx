import { useState } from 'react';
import { useMatch } from 'react-router';
import { Share2 } from 'lucide-react';
import { Button, IconButton } from '@/components';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { useCategories } from '@/features/categories/useCategories';
import { ShareCategoryDialog } from './ShareCategoryDialog';

/**
 * Shares the category being viewed. Shows only on a category page, and only to the
 * workspace owner (the server checks too).
 */
export function ShareButton({ compact = false }: { compact?: boolean }) {
  const { workspace, isOwner } = useWorkspace();
  // The top bar sits outside the category route, so read the id from the URL.
  const categoryId = useMatch('/w/:workspaceId/c/:categoryId')?.params.categoryId;
  const { data: categories = [] } = useCategories(workspace.id);
  const category = categories.find((c) => c.id === categoryId);
  const [open, setOpen] = useState(false);
  if (!isOwner || !category) return null;

  const label = `Share ${category.name}`;
  return (
    <>
      {compact ? (
        <IconButton aria-label={label} onClick={() => setOpen(true)}>
          <Share2 aria-hidden className="size-5" />
        </IconButton>
      ) : (
        <Button
          variant="secondary"
          size="sm"
          aria-label={label}
          icon={<Share2 className="size-4" />}
          onClick={() => setOpen(true)}
        >
          Share
        </Button>
      )}
      <ShareCategoryDialog category={category} open={open} onOpenChange={setOpen} />
    </>
  );
}
