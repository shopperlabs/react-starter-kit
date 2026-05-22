import { Link } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import { stripHtml } from '@/lib/format';
import * as shop from '@/routes/shop';
import type { Collection } from '@/types/shop';

export default function CollectionBanner({
  collection,
}: {
  collection: Collection;
}) {
  const description = stripHtml(collection.description);

  return (
    <Link
      href={shop.collection.url({ collection: collection.slug })}
      className="group relative block overflow-hidden rounded-xl bg-zinc-100 dark:bg-zinc-800"
    >
      <div className="aspect-video sm:aspect-3/2">
        {collection.thumbnail && (
          <img
            src={collection.thumbnail}
            alt={collection.name}
            loading="lazy"
            className="size-full object-cover object-center transition duration-500 group-hover:scale-105"
          />
        )}
        <div className="absolute inset-0 bg-linear-to-t from-zinc-900/80 via-zinc-900/40 to-transparent" />
      </div>

      <div className="absolute inset-x-0 bottom-0 p-6">
        <h3 className="font-heading text-lg font-semibold text-white">
          {collection.name}
        </h3>
        {description && (
          <p className="mt-0.5 line-clamp-2 text-sm text-zinc-200">
            {description}
          </p>
        )}
        <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-white transition-all group-hover:gap-2.5">
          Shop now
          <ArrowRight className="size-4" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}
