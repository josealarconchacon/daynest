import type { ReactNode } from 'react';
import { Link } from 'react-router';

/** Shared frame for the auth screens (Screens › Auth 1–4). */
export function AuthCard({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col items-center bg-bg px-4 pt-[max(env(safe-area-inset-top),48px)] pb-12 sm:justify-center sm:pt-12">
      <Link
        to="/"
        className="mb-8 flex items-center gap-2 rounded-sm focus-visible:outline-2 focus-visible:outline-accent"
      >
        <img src="/favicon.svg" alt="" className="size-8" />
        <span className="font-display text-xl font-semibold">Daynest</span>
      </Link>
      <div className="w-full max-w-[420px] rounded-xl border border-border bg-surface p-6 sm:p-8">
        <h1 className="font-display text-[28px] leading-[1.2] font-semibold">{title}</h1>
        {subtitle ? <p className="mt-2 text-text-2">{subtitle}</p> : null}
        <div className="mt-6">{children}</div>
      </div>
      {footer ? <div className="mt-6 text-sm text-text-2">{footer}</div> : null}
    </div>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="rounded-sm border border-danger/30 bg-danger-soft px-3 py-2.5 text-sm text-danger"
    >
      {message}
    </p>
  );
}

export const textLink =
  'font-medium text-accent hover:text-accent-hover rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';
