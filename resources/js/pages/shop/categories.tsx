import { Head, Link } from '@inertiajs/react';
import Container from '@/components/shop/container';
import * as shop from '@/routes/shop';
import type { Category } from '@/types/shop';

function ShopCategories({ categories }: { categories: Category[] }) {
  const productLabel = (count: number): string =>
    count === 1 ? `${count} product` : `${count} products`;

  return (
    <>
      <Head title="Categories" />

      <Container className="py-8 sm:py-12">
        <div className="text-center">
          <h1 className="font-heading text-3xl font-bold text-zinc-900 dark:text-white">
            Categories
          </h1>
          <p className="mt-2 text-sm text-zinc-500">
            Browse products by category
          </p>
        </div>

        {categories.length === 0 ? (
          <div className="mt-16 flex flex-col items-center justify-center text-center">
            <h3 className="text-sm font-medium text-zinc-900 dark:text-white">
              No categories found
            </h3>
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4">
            {categories.map((category) => (
              <Link
                key={category.id}
                href={shop.category.url({ category: category.slug })}
                className="group relative overflow-hidden rounded-2xl bg-zinc-100 dark:bg-zinc-800"
              >
                <div className="aspect-4/3">
                  {category.thumbnail && (
                    <img
                      src={category.thumbnail}
                      alt={category.name}
                      loading="lazy"
                      className="size-full object-cover object-center transition duration-500 group-hover:scale-105"
                    />
                  )}
                  <div className="absolute inset-0 bg-linear-to-t from-zinc-900/70 to-transparent" />
                </div>
                <div className="absolute inset-x-0 bottom-0 p-4">
                  <h3 className="text-base font-semibold text-white">
                    {category.name}
                  </h3>
                  {category.products_count !== undefined && (
                    <p className="mt-0.5 text-xs text-zinc-300">
                      {productLabel(category.products_count)}
                    </p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </Container>
    </>
  );
}

export default ShopCategories;
