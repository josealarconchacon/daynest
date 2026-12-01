import { Outlet } from 'react-router';

export function PublicLayout() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-[1080px] flex-col px-6 py-8 md:px-8">
      <header className="mb-10 flex items-center gap-2">
        <img src="/favicon.svg" alt="" className="size-7" />
        <span className="font-display text-lg font-semibold">Daynest</span>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
    </div>
  );
}
