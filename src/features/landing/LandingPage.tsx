import { Link } from 'react-router';

const primary =
  'inline-flex h-12 items-center justify-center rounded-md bg-accent px-6 font-medium text-white hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';
const secondary =
  'inline-flex h-12 items-center justify-center rounded-md border border-border-strong bg-surface px-6 font-medium text-text hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

/** Minimal landing. */
export function LandingPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-bg">
      <header className="mx-auto flex w-full max-w-[1080px] items-center justify-between px-6 py-5">
        <span className="flex items-center gap-2">
          <img src="/favicon.svg" alt="" className="size-7" />
          <span className="font-display text-lg font-semibold">Daynest</span>
        </span>
        <Link
          to="/signin"
          className="rounded-sm px-2 py-1 text-sm font-medium text-text-2 hover:text-text focus-visible:outline-2 focus-visible:outline-accent"
        >
          Sign in
        </Link>
      </header>
      <main className="mx-auto flex w-full max-w-[1080px] flex-1 flex-col justify-center px-6 pb-24">
        <h1 className="max-w-3xl font-display text-[clamp(40px,7vw,64px)] leading-[1.05] font-bold">
          Your day, organized together.
        </h1>
        <p className="mt-5 max-w-xl text-lg text-text-2">
          Organize everyday tasks in categories you create, track your progress, and share a
          workspace with family, friends or coworkers by sending one link.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link to="/signup" className={primary}>
            Get started
          </Link>
          <Link to="/signin" className={secondary}>
            I have an account
          </Link>
        </div>
      </main>
    </div>
  );
}
