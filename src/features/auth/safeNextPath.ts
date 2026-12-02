/** Only allow same-site relative paths as `next`, so the param can't redirect off-site. */
export function safeNextPath(next: string | null): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\'))
    return '/app';
  return next;
}
