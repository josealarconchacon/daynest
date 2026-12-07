import { useState } from 'react';
import { Plus } from 'lucide-react';

// Same limit as the task form's title (schema.ts).
const TITLE_MAX = 200;

/** One-line add: type a title, press Enter. The input clears and keeps focus for the next one. */
export function QuickAdd({ onAdd }: { onAdd: (title: string) => void }) {
  const [title, setTitle] = useState('');

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const trimmed = title.trim();
    if (!trimmed) return;

    onAdd(trimmed);
    setTitle('');
  }

  return (
    <form
      onSubmit={submit}
      className="flex h-12 items-center gap-2 rounded-sm border border-border-strong bg-surface px-3 focus-within:border-accent focus-within:ring-3 focus-within:ring-accent/20 md:h-10"
    >
      <Plus className="size-4 shrink-0 text-muted" aria-hidden />
      <input
        aria-label="Add a task"
        placeholder="Add a task…"
        value={title}
        maxLength={TITLE_MAX}
        enterKeyHint="done"
        autoComplete="off"
        onChange={(e) => setTitle(e.target.value)}
        className="min-w-0 flex-1 bg-transparent text-text outline-none placeholder:text-muted md:text-sm"
      />
    </form>
  );
}
