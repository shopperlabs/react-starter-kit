import { Head, Link, router } from '@inertiajs/react';
import { Search } from 'lucide-react';
import { useRef, useState } from 'react';
import Container from '@/components/shop/container';
import ProductCard from '@/components/shop/product-card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import * as shop from '@/routes/shop';
import type { Category, Product } from '@/types/shop';

type Paginated<T> = {
  data: T[];
  current_page: number;
  last_page: number;
  links: Array<{ url: string | null; label: string; active: boolean }>;
};

type Filters = {
  search: string;
  category: number | null;
  sort: string;
};

type Props = {
  products: Paginated<Product>;
  categories: Pick<Category, 'id' | 'name' | 'slug'>[];
  filters: Filters;
};

function ShopIndex({ products, categories, filters }: Props) {
  const [search, setSearch] = useState(filters.search);
  const searchDebounce = useRef<number | undefined>(undefined);

  const onSearchInput = (value: string): void => {
    setSearch(value);
    window.clearTimeout(searchDebounce.current);
    searchDebounce.current = window.setTimeout(() => {
      router.get(
        shop.index.url(),
        { ...filters, search: value },
        { preserveState: true, preserveScroll: true, replace: true },
      );
    }, 300);
  };

  const onSortChange = (value: string): void => {
    router.get(
      shop.index.url(),
      { ...filters, sort: value },
      { preserveState: true, preserveScroll: true, replace: true },
    );
  };

  const filterByCategory = (categoryId: number | null): void => {
    router.get(
      shop.index.url(),
      { ...filters, category: categoryId },
      { preserveState: true, preserveScroll: true, replace: true },
    );
  };

  return (
    <>
      <Head title="Shop" />

      <Container className="py-8 sm:py-12">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-heading text-2xl font-bold text-zinc-900 dark:text-white">
              Shop
            </h1>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
              Browse our entire collection
            </p>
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

        <div className="mt-8 lg:grid lg:grid-cols-4 lg:gap-x-8">
          <aside className="hidden lg:block">
            <div className="mb-6">
              <label htmlFor="shop-search" className="sr-only">
                Search
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400"
                  aria-hidden="true"
                />
                <Input
                  id="shop-search"
                  value={search}
                  onChange={(e) => onSearchInput(e.target.value)}
                  type="search"
                  placeholder="Search products..."
                  className="pl-9"
                />
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
                Categories
              </h3>
              <ul role="list" className="mt-3 space-y-2">
                <li>
                  <button
                    type="button"
                    className={[
                      'text-sm transition',
                      filters.category === null
                        ? 'font-medium text-zinc-900 dark:text-white'
                        : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white',
                    ].join(' ')}
                    onClick={() => filterByCategory(null)}
                  >
                    All
                  </button>
                </li>
                {categories.map((cat) => (
                  <li key={cat.id}>
                    <button
                      type="button"
                      className={[
                        'text-sm transition',
                        filters.category === cat.id
                          ? 'font-medium text-zinc-900 dark:text-white'
                          : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white',
                      ].join(' ')}
                      onClick={() => filterByCategory(cat.id)}
                    >
                      {cat.name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </aside>

          <div className="lg:col-span-3">
            <div className="mb-6 lg:hidden">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400"
                  aria-hidden="true"
                />
                <Input
                  value={search}
                  onChange={(e) => onSearchInput(e.target.value)}
                  type="search"
                  placeholder="Search products..."
                  className="pl-9"
                />
              </div>
            </div>

            {!products.data.length ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <Search
                  className="size-12 text-zinc-300 dark:text-zinc-600"
                  aria-hidden="true"
                />
                <h3 className="mt-4 text-sm font-semibold text-zinc-900 dark:text-white">
                  No products found
                </h3>
                <p className="mt-1 text-sm text-zinc-500">
                  Try adjusting your search or filters.
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:gap-x-6">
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
        </div>
      </Container>
    </>
  );
}

export default ShopIndex;
