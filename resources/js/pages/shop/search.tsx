import { Head, Link, router } from '@inertiajs/react';
import { Search as SearchIcon } from 'lucide-react';
import { useRef, useState } from 'react';
import Container from '@/components/shop/container';
import ProductCard from '@/components/shop/product-card';
import { Input } from '@/components/ui/input';
import { search as searchRoute } from '@/routes/shop';
import type { Product } from '@/types/shop';

type Paginated<T> = {
  data: T[];
  total: number;
  current_page: number;
  last_page: number;
  links: Array<{ url: string | null; label: string; active: boolean }>;
};

type Props = {
  query: string;
  products: Paginated<Product> | null;
};

function ShopSearch({ query, products }: Props) {
  const [search, setSearch] = useState(query);
  const debounceRef = useRef<number | undefined>(undefined);

  const onSearchInput = (value: string): void => {
    setSearch(value);
    window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      router.get(
        searchRoute.url(),
        { q: value },
        { preserveState: true, preserveScroll: true, replace: true },
      );
    }, 300);
  };

  return (
    <>
      <Head title="Search" />

      <Container className="py-8 sm:py-12">
        <div className="mx-auto max-w-xl text-center">
          <h1 className="font-heading text-2xl font-bold text-zinc-900 dark:text-white">
            Search
          </h1>
          <div className="relative mt-6">
            <SearchIcon
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400"
              aria-hidden="true"
            />
            <Input
              value={search}
              onChange={(e) => onSearchInput(e.target.value)}
              type="search"
              placeholder="Search for products..."
              autoFocus
              aria-label="Search"
              className="pl-9"
            />
          </div>
        </div>

        <div className="mt-10">
          {products === null && (
            <p className="text-center text-sm text-zinc-500">
              Type at least 2 characters to search.
            </p>
          )}

          {products && !products.data.length && (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <SearchIcon
                className="size-12 text-zinc-300 dark:text-zinc-600"
                aria-hidden="true"
              />
              <h3 className="mt-4 text-sm font-semibold text-zinc-900 dark:text-white">
                No results found
              </h3>
              <p className="mt-1 text-sm text-zinc-500">
                Try a different search term.
              </p>
            </div>
          )}

          {products && products.data.length > 0 && (
            <>
              <p className="mb-6 text-sm text-zinc-500">
                {products.total} {products.total === 1 ? 'result' : 'results'}{' '}
                for "
                <span className="font-medium text-zinc-900 dark:text-white">
                  {query}
                </span>
                "
              </p>

              <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:gap-x-6">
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
        </div>
      </Container>
    </>
  );
}

export default ShopSearch;
