import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Search, X } from 'lucide-react';
import { IconButton } from '@/components';
import { cn } from '@/lib/cn';

/** Wait after the last keystroke before searching. */
const SEARCH_DEBOUNCE_MS = 150;

export function SearchBox({ compact = false }: { compact?: boolean }) {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const [text, setText] = useState(q);
  const [open, setOpen] = useState(false);

  // The URL changed elsewhere (Back, a nav link): show what it says now.
  const [seenQ, setSeenQ] = useState(q);
  if (q !== seenQ) {
    setSeenQ(q);
    setText(q);
  }

  useEffect(() => {
    if (text === q) return;
    const id = setTimeout(() => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (text.trim()) next.set('q', text);
          else next.delete('q');
          return next;
        },
        { replace: true },
      );
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [text, q, setParams]);

  function clear() {
    setText('');
    setOpen(false);
  }

  if (compact && !open && !text) {
    return (
      <IconButton aria-label="Search tasks" onClick={() => setOpen(true)}>
        <Search aria-hidden className="size-5" />
      </IconButton>
    );
  }

  return (
    <div
      role="search"
      className={cn(
        'flex items-center gap-2 bg-surface',
        compact ? 'absolute inset-x-0 top-0 z-10 h-14 px-3' : 'w-full max-w-sm',
      )}
    >
      <div className="flex h-10 flex-1 items-center gap-2 rounded-full border border-border bg-bg px-3 focus-within:border-accent focus-within:ring-3 focus-within:ring-accent/20 lg:h-9">
        <Search aria-hidden className="size-4 shrink-0 text-muted" />
        <input
          type="search"
          aria-label="Search tasks"
          placeholder="Search tasks"
          value={text}
          autoFocus={compact}
          enterKeyHint="search"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') clear();
          }}
          className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted md:text-sm [&::-webkit-search-cancel-button]:hidden"
        />
      </div>
      {text || compact ? (
        <IconButton aria-label="Clear search" onClick={clear}>
          <X aria-hidden className="size-4" />
        </IconButton>
      ) : null}
    </div>
  );
}
