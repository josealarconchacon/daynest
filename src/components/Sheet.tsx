import * as Dialog from '@radix-ui/react-dialog';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Full-screen for long forms such as Edit task (§3.2). */
  fullScreen?: boolean;
  children: ReactNode;
}

/**
 * Mobile bottom sheet (§3.2). Tap scrim / Esc closes; uses 100dvh and safe-area padding.
 * TODO Phase 7: swipe-down to close and close-on-browser-Back (push a history entry on open).
 */
export function Sheet({ open, onOpenChange, title, fullScreen = false, children }: SheetProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-scrim" />
        <Dialog.Content
          className={cn(
            'fixed inset-x-0 bottom-0 z-50 flex flex-col bg-surface shadow-modal focus:outline-none',
            'animate-sheet-up pb-[env(safe-area-inset-bottom)]',
            fullScreen ? 'h-dvh' : 'max-h-[90dvh] rounded-t-xl',
          )}
        >
          {!fullScreen && (
            <div aria-hidden className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-border-strong" />
          )}
          <Dialog.Title className="px-5 pt-4 pb-2 text-xl font-semibold">{title}</Dialog.Title>
          <Dialog.Description className="sr-only">{title}</Dialog.Description>
          <div className="overflow-y-auto px-5 pb-5">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
