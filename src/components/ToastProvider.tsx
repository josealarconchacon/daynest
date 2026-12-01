import { Toaster } from 'sonner';
import { useBreakpoint } from '@/lib/breakpoints';

/** §4.4: 3.4 s, max 3, bottom-right on desktop, above the tab bar on mobile. */
export function ToastProvider() {
  const bp = useBreakpoint();
  return (
    <Toaster
      position={bp === 'mobile' ? 'bottom-center' : 'bottom-right'}
      offset={bp === 'mobile' ? 96 : 24}
      visibleToasts={3}
      duration={3400}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            'flex items-center gap-3 rounded-md bg-text px-4 py-3 text-sm text-white shadow-menu min-w-[280px]',
          error: '!bg-danger',
          info: '!bg-toast-info',
          actionButton: 'ml-auto font-semibold underline',
        },
      }}
    />
  );
}
