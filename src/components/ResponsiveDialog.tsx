import type { ReactNode } from 'react';
import { useBreakpoint } from '@/lib/breakpoints';
import { Modal, type ModalProps } from './Modal';
import { Sheet } from './Sheet';

/** a centered modal on tablet/desktop, a bottom sheet on mobile. */
export function ResponsiveDialog({
  open,
  onOpenChange,
  title,
  description,
  maxWidth,
  children,
}: ModalProps & { children: ReactNode }) {
  const bp = useBreakpoint();
  if (bp === 'mobile') {
    return (
      <Sheet open={open} onOpenChange={onOpenChange} title={title}>
        {children}
      </Sheet>
    );
  }
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      maxWidth={maxWidth}
    >
      {children}
    </Modal>
  );
}
