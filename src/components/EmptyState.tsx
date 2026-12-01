import type { ReactNode } from 'react';

export interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  body: string;
  action?: ReactNode;
}

/** §3.4: every view has its own copy. Never show fake/sample content. */
export function EmptyState({ icon, title, body, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-border bg-surface px-6 py-12 text-center">
      <div aria-hidden className="grid size-12 place-items-center rounded-md bg-accent-soft text-accent">
        {icon}
      </div>
      <h3 className="text-[17px] leading-[1.3] font-semibold">{title}</h3>
      <p className="max-w-sm text-text-2">{body}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
