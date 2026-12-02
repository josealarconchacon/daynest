import { Skeleton } from '@/components';

/** when the stored session is checked, show the app shell — never the sign-in form. */
export function AppShellSkeleton() {
  return (
    <div className="flex min-h-dvh bg-bg" aria-busy="true">
      <aside className="hidden w-[248px] shrink-0 border-r border-border bg-sidebar lg:block" />
      <div className="flex flex-1 flex-col">
        <div className="h-14 border-b border-border bg-surface" />
        <main className="mx-auto w-full max-w-[1080px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <Skeleton rows={4} />
        </main>
      </div>
    </div>
  );
}
