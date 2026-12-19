import { useEffect, useId, useRef, useState } from 'react';
import { Check, Copy, Send, TriangleAlert } from 'lucide-react';
import { toast } from 'sonner';
import { Button, LoadError, Skeleton } from '@/components';
import { ResponsiveDialog } from '@/components/ResponsiveDialog';
import { useWorkspace } from '@/app/providers/workspaceContext';
import { useBreakpoint } from '@/lib/breakpoints';
import { copyText } from '@/lib/clipboard';
import { cn } from '@/lib/cn';
import { MembersList } from './MembersList';
import { useShareLink } from './useShareLink';

const COPIED_MS = 2000;

/** The owner's Share window for one category. Content is mounted only while open. */
export function ShareCategoryDialog({
  category,
  open,
  onOpenChange,
}: {
  category: { id: string; name: string };
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Share ${category.name}`}
      description="People with the link sign in to see and edit this category's tasks. They won't see your other categories."
      maxWidth={560}
    >
      {open ? <ShareBody categoryId={category.id} /> : null}
    </ResponsiveDialog>
  );
}

function ShareBody({ categoryId }: { categoryId: string }) {
  const { workspace } = useWorkspace();
  const link = useShareLink(categoryId);
  const switchLabelId = useId();
  const [confirmingReplace, setConfirmingReplace] = useState(false);

  if (link.isPending) return <Skeleton rows={2} />;
  if (link.isError) {
    return (
      <LoadError message="We couldn't load the share link." onRetry={() => void link.refetch()} />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <span id={switchLabelId} className="font-medium">
          Share with a link
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={link.isOn}
          aria-labelledby={switchLabelId}
          disabled={link.isSaving}
          onClick={() => (link.isOn ? link.revoke() : link.enable())}
          className={cn(
            'relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-45',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
            link.isOn ? 'bg-accent' : 'bg-border-strong',
          )}
        >
          <span
            aria-hidden
            className={cn(
              'absolute top-1 left-1 size-5 rounded-full bg-white shadow transition-transform motion-reduce:transition-none',
              link.isOn && 'translate-x-5',
            )}
          />
        </button>
      </div>

      {link.url ? (
        <>
          <LinkRow url={link.url} />

          <p className="flex gap-2 rounded-md border border-warning-border bg-warning-bg p-3 text-sm text-warning-ink">
            <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
            Only share this link with people you trust. Anyone who signs in with it can edit this
            category&apos;s tasks, until you replace or turn off the link.
          </p>

          {confirmingReplace ? (
            <div
              role="alertdialog"
              aria-label="Replace link"
              className="flex flex-col gap-3 rounded-md border border-border p-3"
            >
              <p className="text-sm">Anyone using the current link will lose access.</p>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={() => setConfirmingReplace(false)}>
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  loading={link.isSaving}
                  onClick={() => {
                    link.regenerate();
                    setConfirmingReplace(false);
                  }}
                >
                  Replace link
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="ghost"
                size="sm"
                disabled={link.isSaving}
                onClick={() => setConfirmingReplace(true)}
              >
                Replace link
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={link.isSaving}
                onClick={link.revoke}
                className="text-danger"
              >
                Revoke link
              </Button>
            </div>
          )}
        </>
      ) : (
        <p className="text-sm text-text-2">Sharing is off. Only you can see this category.</p>
      )}

      {/* Lists the category's joiners from 5S-4; until then, the workspace's members. */}
      <MembersList workspaceId={workspace.id} linkUrl={link.url} />
    </div>
  );
}

/** The link, Copy (with "Copied" for 2 s), and on phones "Send link…". */
function LinkRow({ url }: { url: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);
  const canSend = useBreakpoint() === 'mobile' && typeof navigator.share === 'function';

  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(id);
  }, [copied]);

  async function copy() {
    if (await copyText(url)) {
      setCopied(true);
      toast('Link copied');
    } else {
      // Leave it selected so a long-press or Ctrl+C still works.
      inputRef.current?.select();
      toast.error("Couldn't copy. The link is selected: copy it from there.");
    }
  }

  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <input
        ref={inputRef}
        readOnly
        value={url}
        aria-label="Share link"
        onFocus={(e) => e.currentTarget.select()}
        className="h-12 min-w-0 flex-1 rounded-sm border border-border bg-bg px-3 text-base text-text-2 outline-none focus:border-accent md:h-10 md:text-sm"
      />
      <div className="flex gap-2">
        <Button
          variant="secondary"
          icon={copied ? <Check className="size-4" /> : <Copy className="size-4" />}
          onClick={() => void copy()}
          className="flex-1"
        >
          {copied ? 'Copied' : 'Copy link'}
        </Button>
        {canSend ? (
          <Button
            variant="secondary"
            icon={<Send className="size-4" />}
            // Closing the share sheet without sending rejects; nothing to report.
            onClick={() => void navigator.share({ url }).catch(() => undefined)}
            className="flex-1"
          >
            Send link…
          </Button>
        ) : null}
      </div>
    </div>
  );
}
