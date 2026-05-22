import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useInitials } from '@/hooks/use-initials';
import type { User } from '@/types';

export function UserInfo({
  user,
  showEmail = false,
}: {
  user: User;
  showEmail?: boolean;
}) {
  const getInitials = useInitials();
  const composedName =
    `${user.first_name ?? ''} ${user.last_name ?? ''}`.trim();
  const displayName = user.full_name || composedName || user.email || '';

  return (
    <>
      <Avatar className="size-8 overflow-hidden rounded-full">
        <AvatarImage src={user.avatar} alt={displayName} />
        <AvatarFallback className="rounded-lg bg-neutral-200 text-black dark:bg-neutral-700 dark:text-white">
          {getInitials(displayName)}
        </AvatarFallback>
      </Avatar>
      <div className="grid flex-1 text-left text-sm/tight">
        <span className="truncate font-medium">{displayName}</span>
        {showEmail && (
          <span className="truncate text-xs text-muted-foreground">
            {user.email}
          </span>
        )}
      </div>
    </>
  );
}
