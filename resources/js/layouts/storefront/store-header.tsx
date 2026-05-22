import { Link, usePage } from '@inertiajs/react';
import { Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { useState } from 'react';
import AnnouncementBar from '@/components/shop/announcement-bar';
import BrandIcon from '@/components/shop/brand-icon';
import Container from '@/components/shop/container';
import { useShop } from '@/hooks/use-shop';
import { dashboard, home, login, logout, register } from '@/routes';
import * as shop from '@/routes/shop';
import type { NavCategory } from '@/types/shop';

export default function StoreHeader() {
  const page = usePage();
  const { cartCount } = useShop();
  const [mobileOpen, setMobileOpen] = useState(false);
  const currentUrl = page.url ?? '';
  const navCategories = (page.props.shop?.nav_categories ??
    []) as NavCategory[];
  const user = page.props.auth?.user;

  const isActive = (path: string): boolean => {
    if (path === '/') return currentUrl === '/' || currentUrl === '';
    return currentUrl.startsWith(path);
  };

  const isCategoryActive = (slug: string): boolean =>
    currentUrl.startsWith(`/categories/${slug}`);

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/80 backdrop-blur-xl dark:border-white/10 dark:bg-zinc-900">
      <AnnouncementBar message="Summer Sale For All Swim Suits And Free Express Delivery - OFF 50%!" />

      <Container>
        <div className="flex h-16 items-center justify-between">
          <button
            type="button"
            className="-ml-2 rounded-md p-2 text-zinc-500 hover:text-zinc-900 lg:hidden dark:hover:text-white"
            aria-label="Open menu"
            onClick={() => setMobileOpen(!mobileOpen)}
          >
            {!mobileOpen ? (
              <Menu className="size-5" aria-hidden="true" />
            ) : (
              <X className="size-5" aria-hidden="true" />
            )}
          </button>

          <Link href={home.url()} className="flex items-center gap-2">
            <BrandIcon className="size-8 fill-current text-black dark:text-white" />
          </Link>

          <nav role="navigation" className="hidden items-center gap-6 lg:flex">
            <Link
              href={home.url()}
              className={[
                'text-sm transition',
                isActive('/') && !currentUrl.startsWith('/shop')
                  ? 'font-medium text-zinc-900 dark:text-white'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white',
              ].join(' ')}
            >
              Home
            </Link>
            <Link
              href={shop.index.url()}
              className={[
                'text-sm transition',
                currentUrl === '/shop' || currentUrl.startsWith('/shop?')
                  ? 'font-medium text-zinc-900 dark:text-white'
                  : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white',
              ].join(' ')}
            >
              Shop
            </Link>
            {navCategories.map((category) => (
              <Link
                key={category.id}
                href={shop.category.url({ category: category.slug })}
                className={[
                  'text-sm transition',
                  isCategoryActive(category.slug)
                    ? 'font-medium text-zinc-900 dark:text-white'
                    : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-white',
                ].join(' ')}
              >
                {category.name}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-4">
            <Link
              href={shop.search.url()}
              className="text-zinc-500 transition hover:text-zinc-900 dark:hover:text-white"
              aria-label="Search"
            >
              <Search className="size-5" aria-hidden="true" />
            </Link>

            <Link
              href={shop.cart.url()}
              className="relative text-zinc-500 transition hover:text-zinc-900 dark:hover:text-white"
              aria-label="Cart"
            >
              <ShoppingBag className="size-5" aria-hidden="true" />
              {cartCount > 0 && (
                <span className="absolute -top-2 -right-2 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-zinc-900 px-1 text-[10px] font-medium text-white dark:bg-white dark:text-zinc-900">
                  {cartCount}
                </span>
              )}
            </Link>

            {user ? (
              <Link
                href={dashboard.url()}
                className="hidden text-zinc-500 transition hover:text-zinc-900 lg:inline-flex dark:hover:text-white"
                aria-label="Account"
              >
                <User className="size-5" aria-hidden="true" />
              </Link>
            ) : (
              <Link
                href={login.url()}
                className="hidden text-zinc-500 transition hover:text-zinc-900 lg:inline-flex dark:hover:text-white"
                aria-label="Sign in"
              >
                <User className="size-5" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      </Container>

      {mobileOpen && (
        <div className="border-t border-zinc-200 lg:hidden dark:border-zinc-700">
          <div className="mx-auto max-w-7xl space-y-3 p-4 sm:px-6">
            <Link
              href={home.url()}
              className="block text-sm text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
              onClick={() => setMobileOpen(false)}
            >
              Home
            </Link>
            <Link
              href={shop.index.url()}
              className="block text-sm text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
              onClick={() => setMobileOpen(false)}
            >
              Shop
            </Link>
            {navCategories.map((category) => (
              <Link
                key={category.id}
                href={shop.category.url({ category: category.slug })}
                className="block text-sm text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                onClick={() => setMobileOpen(false)}
              >
                {category.name}
              </Link>
            ))}

            <div className="space-y-3 border-t border-zinc-200 pt-3 dark:border-zinc-700">
              {user ? (
                <>
                  <Link
                    href={dashboard.url()}
                    className="block text-sm text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                    onClick={() => setMobileOpen(false)}
                  >
                    My account
                  </Link>
                  <form method="POST" action={logout.url()}>
                    <button
                      type="submit"
                      className="text-sm text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                    >
                      Log out
                    </button>
                  </form>
                </>
              ) : (
                <>
                  <Link
                    href={login.url()}
                    className="block text-sm text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                    onClick={() => setMobileOpen(false)}
                  >
                    Log in
                  </Link>
                  <Link
                    href={register.url()}
                    className="block text-sm text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                    onClick={() => setMobileOpen(false)}
                  >
                    Create account
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
