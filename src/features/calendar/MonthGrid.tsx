import { format, parseISO } from 'date-fns';
import type { IsoDate } from '@/lib/dates';
import { cn } from '@/lib/cn';
import { monthGrid, weekdayNames, type DayCount } from './month';

const WEEKDAYS = weekdayNames();

/** 'Tuesday, December 15, 2 open, 1 done' — what a screen reader hears for a day. */
function dayLabel(date: IsoDate, count: DayCount | undefined): string {
  const parts = [format(parseISO(date), 'EEEE, MMMM d')];
  if (count?.open) parts.push(`${count.open} open`);
  if (count?.done) parts.push(`${count.done} done`);
  return parts.join(', ');
}

/** One month as a Sunday-first table. Days with tasks get a dot; tapping a day selects it. */
export function MonthGrid({
  month,
  selected,
  today,
  counts,
  onSelect,
}: {
  /** Any day in the month to show. */
  month: IsoDate;
  selected: IsoDate;
  today: IsoDate;
  counts: ReadonlyMap<IsoDate, DayCount>;
  onSelect: (date: IsoDate) => void;
}) {
  return (
    <table className="w-full table-fixed border-collapse">
      <thead>
        <tr>
          {WEEKDAYS.map((d) => (
            <th
              key={d.short}
              scope="col"
              abbr={d.long}
              className="pb-2 text-xs font-medium text-muted"
            >
              {d.short}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {monthGrid(month).map((week) => (
          <tr key={week[0]?.date}>
            {week.map(({ date, inMonth }) => {
              const count = counts.get(date);
              const isSelected = date === selected;
              const isToday = date === today;
              return (
                <td key={date} className="p-0.5">
                  <button
                    type="button"
                    onClick={() => onSelect(date)}
                    aria-label={dayLabel(date, count)}
                    aria-pressed={isSelected}
                    aria-current={isToday ? 'date' : undefined}
                    className={cn(
                      'flex h-12 w-full flex-col items-center justify-center gap-1 rounded-md text-sm tabular-nums transition-colors lg:h-16',
                      'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent',
                      isSelected
                        ? 'bg-accent text-white'
                        : cn('hover:bg-hover', inMonth ? 'text-text' : 'text-muted/60'),
                      isToday && !isSelected && 'font-semibold text-accent ring-1 ring-accent',
                    )}
                  >
                    {Number(date.slice(8))}
                    {/* Filled dot: something open. Hollow dot: all done. */}
                    <span
                      aria-hidden
                      className={cn(
                        'size-1.5 rounded-full',
                        !count && 'invisible',
                        count?.open
                          ? isSelected
                            ? 'bg-white'
                            : 'bg-accent'
                          : cn('border', isSelected ? 'border-white' : 'border-muted'),
                      )}
                    />
                  </button>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
