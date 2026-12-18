import { useState } from 'react';
import { Share2 } from 'lucide-react';
import { Button, IconButton } from '@/components';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { ShareWorkspaceDialog } from './ShareWorkspaceDialog';

/** Opens the Share window. Owner only: hidden for everyone else (the server checks too). */
export function ShareButton({ compact = false }: { compact?: boolean }) {
  const { isOwner } = useWorkspace();
  const [open, setOpen] = useState(false);
  if (!isOwner) return null;

  return (
    <>
      {compact ? (
        <IconButton aria-label="Share" onClick={() => setOpen(true)}>
          <Share2 aria-hidden className="size-5" />
        </IconButton>
      ) : (
        <Button
          variant="secondary"
          size="sm"
          icon={<Share2 className="size-4" />}
          onClick={() => setOpen(true)}
        >
          Share
        </Button>
      )}
      <ShareWorkspaceDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
