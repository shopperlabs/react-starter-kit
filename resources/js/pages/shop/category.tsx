import { Head, Link, router } from '@inertiajs/react';
import { Search } from 'lucide-react';
import Container from '@/components/shop/container';
import ProductCard from '@/components/shop/product-card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { stripHtml } from '@/lib/format';
import { home } from '@/routes';
import * as shop from '@/routes/shop';
import type { Category, Product } from '@/types/shop';

type Paginated<T> = {
  data: T[];
  current_page: number;
  last_page: number;
  links: Array<{ url: string | null; label: string; active: boolean }>;
};

type Props = {
  category: Category;
  products: Paginated<Product>;
  filters: { sort: string };
};

function ShopCategory({ category, products, filters }: Props) {
  const onSortChange = (value: string): void => {
    router.get(
      shop.category.url({ category: category.slug }),
      { sort: value },
      { preserveState: true, preserveScroll: true, replace: true },
    );
  };

  return (
    <>
      <Head title={category.name} />

      <Container className="py-8 sm:py-12">
        <nav
          className="mb-8 flex items-center gap-2 text-sm text-zinc-500"
          aria-label="Breadcrumb"
        >
          <Link
            href={home.url()}
            className="transition hover:text-zinc-900 dark:hover:text-white"
          >
            Home
          </Link>
          <span>/</span>
          <Link
            href={shop.categories.url()}
            className="transition hover:text-zinc-900 dark:hover:text-white"
          >
            Categories
          </Link>
          <span>/</span>
          <span className="text-zinc-900 dark:text-white">{category.name}</span>
        </nav>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-heading text-2xl font-bold text-zinc-900 dark:text-white">
              {category.name}
            </h1>
            {category.description && (
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                {stripHtml(category.description)}
              </p>
            )}
          </div>

          <Select value={filters.sort} onValueChange={onSortChange}>
            <SelectTrigger className="w-auto" aria-label="Sort">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="latest">Newest</SelectItem>
              <SelectItem value="name">Name</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {!products.data.length ? (
          <div className="mt-16 flex flex-col items-center justify-center text-center">
            <Search
              className="size-12 text-zinc-300 dark:text-zinc-600"
              aria-hidden="true"
            />
            <h3 className="mt-4 text-sm font-semibold text-zinc-900 dark:text-white">
              No products in this category
            </h3>
          </div>
        ) : (
          <>
            <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:gap-x-6">
              {products.data.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>

            {products.last_page > 1 && (
              <nav
                className="mt-8 flex justify-center gap-1"
                aria-label="Pagination"
              >
                {products.links.map((link) => (
                  <Link
                    key={link.label}
                    href={link.url ?? '#'}
                    className={[
                      'inline-flex h-9 min-w-9 items-center justify-center rounded-md px-3 text-sm transition',
                      link.active
                        ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                        : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800',
                      link.url === null && 'pointer-events-none opacity-40',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    dangerouslySetInnerHTML={{ __html: link.label }}
                  />
                ))}
              </nav>
            )}
          </>
        )}
      </Container>
    </>
  );
}

export default ShopCategory;
