import { useState } from 'react';
import { toast } from 'sonner';
import { LayoutGrid, Plus } from 'lucide-react';
import { Button, EmptyState, Input, Modal, Sheet, Skeleton } from '@/components';
import { useBreakpoint } from '@/lib/breakpoints';

/**
 * Phase 0 placeholder: proves tokens + base components render.
 * Replace with the real Landing page in Phase 8.
 */
export function FoundationPage() {
  const bp = useBreakpoint();
  const [open, setOpen] = useState(false);
  const Dialog = bp === 'mobile' ? Sheet : Modal;

  return (
    <div className="flex flex-col gap-8">
      <section>
        <h1 className="text-[clamp(40px,6vw,64px)] leading-[1.05] font-bold">
          Your day, organized together.
        </h1>
        <p className="mt-3 text-text-2">
          Phase 0 foundation is running. Layout mode: <strong>{bp}</strong>.
        </p>
      </section>

      <section className="flex flex-wrap gap-3">
        <Button icon={<Plus className="size-4" aria-hidden />} onClick={() => setOpen(true)}>
          New task
        </Button>
        <Button variant="secondary" onClick={() => toast('Link copied')}>
          Show toast
        </Button>
        <Button variant="ghost" onClick={() => toast.error("You're offline. That change wasn't saved.")}>
          Error toast
        </Button>
        <Button variant="danger" loading>
          Deleting
        </Button>
      </section>

      <EmptyState
        icon={<LayoutGrid className="size-6" />}
        title="Start organizing your day"
        body="Create your first category to organize your everyday tasks."
        action={<Button icon={<Plus className="size-4" aria-hidden />}>Create Category</Button>}
      />

      <Skeleton rows={2} delayMs={0} />

      <Dialog open={open} onOpenChange={setOpen} title="New task">
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            setOpen(false);
            toast('Task created');
          }}
        >
          <Input label="Title" name="title" autoFocus required maxLength={200} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
