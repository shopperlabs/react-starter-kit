import { X } from 'lucide-react';
import { useState } from 'react';
import Container from './container';

export default function AnnouncementBar({
  message,
}: {
  message?: string | null;
}) {
  const [dismissed, setDismissed] = useState(false);

  if (!message || dismissed) {
    return null;
  }

  return (
    <div className="relative bg-zinc-900 dark:bg-white">
      <Container>
        <div className="flex items-center justify-center py-2">
          <p className="text-center text-xs font-medium text-white sm:text-sm dark:text-zinc-900">
            {message}
          </p>
          <button
            type="button"
            className="absolute right-4 text-white/60 hover:text-white dark:text-zinc-400 dark:hover:text-zinc-900"
            aria-label="Dismiss"
            onClick={() => setDismissed(true)}
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      </Container>
    </div>
  );
}
