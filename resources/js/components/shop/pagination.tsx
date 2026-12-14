import { Link } from '@inertiajs/react';

type PaginationLink = {
  url: string | null;
  label: string;
  active: boolean;
};

const linkClass =
  'inline-flex h-9 min-w-9 items-center justify-center rounded-md px-3 text-sm transition';

export default function Pagination({ links }: { links: PaginationLink[] }) {
  return (
    <nav className="mt-8 flex justify-center gap-1" aria-label="Pagination">
      {links.map((link, index) =>
        link.url === null ? (
          <span
            key={index}
            aria-disabled="true"
            className={`${linkClass} text-zinc-600 opacity-40 dark:text-zinc-300`}
            dangerouslySetInnerHTML={{ __html: link.label }}
          />
        ) : (
          <Link
            key={index}
            href={link.url}
            aria-current={link.active ? 'page' : undefined}
            className={`${linkClass} ${
              link.active
                ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
            dangerouslySetInnerHTML={{ __html: link.label }}
          />
        ),
      )}
    </nav>
  );
}
