import { useId } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import { Avatar } from '@/components/Avatar';
import { useAuth } from '@/app/providers/authContext';
import { getSupabase } from '@/lib/supabase';

interface Joiner {
  userId: string;
  name: string;
  joinedAt: string;
}

/**
 * Who joined this category through its link and still has access.
 * People whose link was turned off or replaced are left out.
 */
function useJoiners(categoryId: string, linkUrl: string | null) {
  return useQuery({
    // The link is part of the key: turning it off or replacing it reloads the list.
    queryKey: ['categoryMembers', categoryId, linkUrl],
    queryFn: async (): Promise<Joiner[]> => {
      const { data, error } = await getSupabase()
        .from('category_members')
        .select('user_id, display_name, joined_at, link:workspace_share_links(revoked_at)')
        .eq('category_id', categoryId)
        .order('joined_at');
      if (error) throw error;
      return data
        .filter((m) => m.link !== null && m.link.revoked_at === null)
        .map((m) => ({ userId: m.user_id, name: m.display_name, joinedAt: m.joined_at }));
    },
  });
}

/** "People with access" in a category's Share window (owner only, so the viewer is the owner). */
export function MembersList({
  categoryId,
  linkUrl,
}: {
  categoryId: string;
  linkUrl: string | null;
}) {
  const { profile } = useAuth();
  const joiners = useJoiners(categoryId, linkUrl);
  const titleId = useId();

  if (joiners.isPending) return null;
  if (joiners.isError) {
    return <p className="text-sm text-text-2">We couldn't load who has access.</p>;
  }

  const ownerName = profile?.display_name ?? 'You';
  return (
    <section aria-labelledby={titleId} className="flex flex-col gap-2 border-t border-border pt-4">
      <h3 id={titleId} className="text-sm font-semibold">
        People with access ({joiners.data.length + 1})
      </h3>
      <ul className="flex flex-col gap-1">
        <Row name={ownerName} detail="Owner" you />
        {joiners.data.map((m) => (
          <Row
            key={m.userId}
            name={m.name}
            detail={`Joined ${format(parseISO(m.joinedAt), 'MMM d')}`}
          />
        ))}
      </ul>
      {joiners.data.length === 0 ? (
        <p className="text-sm text-text-2">
          Only you so far. People who join with the link will show here.
        </p>
      ) : null}
    </section>
  );
}

function Row({ name, detail, you = false }: { name: string; detail: string; you?: boolean }) {
  return (
    <li className="flex items-center gap-3 py-1.5">
      <Avatar name={name} size={32} />
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">
          {name}
          {you ? <span className="font-normal text-muted"> (you)</span> : null}
        </p>
        <p className="text-[13px] text-muted">{detail}</p>
      </div>
    </li>
  );
}
