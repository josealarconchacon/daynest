import { useId } from 'react';
import type { TodayProgress } from './stats';

/** "Today's progress": a bar for completed ÷ due today, or "Nothing due today". */
export function ProgressCard({ progress }: { progress: TodayProgress }) {
  const titleId = useId();
  const { done, total, percent } = progress;

  return (
    <section
      aria-labelledby={titleId}
      className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={titleId} className="font-semibold">
          Today&apos;s progress
        </h2>
        {total ? <span className="text-sm text-text-2 tabular-nums">{percent}%</span> : null}
      </div>

      {total ? (
        <>
          <div
            role="progressbar"
            aria-labelledby={titleId}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="h-2 overflow-hidden rounded-full bg-hover"
          >
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-300 motion-reduce:transition-none"
              style={{ width: `${percent}%` }}
            />
          </div>
          <p className="text-sm text-text-2">
            {done} of {total} done
          </p>
        </>
      ) : (
        <p className="text-sm text-text-2">Nothing due today</p>
      )}
    </section>
  );
}
