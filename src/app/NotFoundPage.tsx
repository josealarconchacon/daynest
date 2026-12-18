import type { ReactNode } from 'react';
import { Link } from 'react-router';

/** The shared look of the public message pages: 404, and `/revoked`. */
export function StatusMessage({
  title,
  body,
  to,
  linkLabel,
  icon,
}: {
  title: string;
  body: string;
  to: string;
  linkLabel: string;
  icon?: ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-16 text-center">
      {icon ? (
        <div
          aria-hidden
          className="mb-4 grid size-12 place-items-center rounded-md bg-accent-soft text-accent"
        >
          {icon}
        </div>
      ) : null}
      <h1 className="text-[28px] font-semibold">{title}</h1>
      <p className="mt-3 text-text-2">{body}</p>
      <Link to={to} className="mt-6 inline-block font-medium text-accent hover:text-accent-hover">
        {linkLabel}
      </Link>
    </div>
  );
}

export function NotFoundPage() {
  return (
    <StatusMessage
      title="We can't find that page."
      body="Check the address, or head back home."
      to="/"
      linkLabel="Go home"
    />
  );
}
