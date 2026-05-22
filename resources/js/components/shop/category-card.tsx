import { Link } from '@inertiajs/react';
import * as shop from '@/routes/shop';
import type { Category } from '@/types/shop';

export default function CategoryCard({ category }: { category: Category }) {
  return (
    <Link
      href={shop.category.url({ category: category.slug })}
      className="group relative flex flex-col items-center"
    >
      <div className="relative size-24 overflow-hidden rounded-full bg-zinc-100 ring-2 ring-transparent transition group-hover:ring-zinc-900 dark:bg-zinc-800 dark:group-hover:ring-white">
        {category.thumbnail && (
          <img
            src={category.thumbnail}
            alt={category.name}
            loading="lazy"
            className="size-full object-cover object-center"
          />
        )}
      </div>
      <span className="mt-3 text-center text-sm font-medium text-zinc-900 transition group-hover:text-zinc-600 dark:text-white dark:group-hover:text-zinc-300">
        {category.name}
      </span>
    </Link>
  );
}
