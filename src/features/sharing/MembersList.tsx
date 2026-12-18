import { useId } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import { Avatar } from '@/components/Avatar';
import { useAuth } from '@/app/providers/authContext';
import { getSupabase } from '@/lib/supabase';

interface Member {
  userId: string;
  name: string;
  role: 'owner' | 'editor';
  kind: 'registered' | 'guest';
  joinedAt: string;
}

/**
 * Who has access now: the owner, plus everyone who joined through the active link.
 * People who joined through a revoked or replaced link have lost access, so they're left out.
 */
function useMembers(workspaceId: string, linkUrl: string | null) {
  return useQuery({
    // The link is part of the key: turning it off or replacing it reloads the list.
    queryKey: ['members', workspaceId, linkUrl],
    queryFn: async (): Promise<Member[]> => {
      const { data, error } = await getSupabase()
        .from('workspace_members')
        .select(
          'user_id, role, kind, display_name, joined_at, link:workspace_share_links(revoked_at)',
        )
        .eq('workspace_id', workspaceId)
        .order('joined_at');
      if (error) throw error;
      return data
        .filter((m) => m.role === 'owner' || (m.link !== null && m.link.revoked_at === null))
        .map((m) => ({
          userId: m.user_id,
          name: m.display_name,
          role: m.role,
          kind: m.kind,
          joinedAt: m.joined_at,
        }))
        .sort((a, b) => Number(b.role === 'owner') - Number(a.role === 'owner'));
    },
  });
}

function detail(m: Member): string {
  if (m.role === 'owner') return 'Owner';
  const who = m.kind === 'guest' ? 'Guest' : 'Has an account';
  return `${who} · joined ${format(parseISO(m.joinedAt), 'MMM d')}`;
}

/** "People with access" in the Share window (owner only). */
export function MembersList({
  workspaceId,
  linkUrl,
}: {
  workspaceId: string;
  linkUrl: string | null;
}) {
  const { user } = useAuth();
  const members = useMembers(workspaceId, linkUrl);
  const titleId = useId();

  if (members.isPending) return null;
  if (members.isError) {
    return <p className="text-sm text-text-2">We couldn't load who has access.</p>;
  }

  const list = members.data;
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2 border-t border-border pt-4">
      <h3 id={titleId} className="text-sm font-semibold">
        People with access ({list.length})
      </h3>
      <ul className="flex flex-col gap-1">
        {list.map((m) => (
          <li key={m.userId} className="flex items-center gap-3 py-1.5">
            <Avatar name={m.name} guest={m.kind === 'guest'} size={32} />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">
                {m.name}
                {m.userId === user?.id ? (
                  <span className="font-normal text-muted"> (you)</span>
                ) : null}
              </p>
              <p className="text-[13px] text-muted">{detail(m)}</p>
            </div>
          </li>
        ))}
      </ul>
      {list.length === 1 ? (
        <p className="text-sm text-text-2">
          Only you so far. People who join with the link will show here.
        </p>
      ) : null}
    </section>
  );
}
