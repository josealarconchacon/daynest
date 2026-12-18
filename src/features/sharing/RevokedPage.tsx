import { Link2Off } from 'lucide-react';
import { StatusMessage } from '@/app/NotFoundPage';

/** Where a share link that was turned off or replaced leads. */
export function RevokedPage() {
  return (
    <StatusMessage
      icon={<Link2Off className="size-6" />}
      title="This link no longer works"
      body="Ask them to send you a new one."
      to="/signin"
      linkLabel="Sign in"
    />
  );
}
