import { Link, usePage } from '@inertiajs/react';
import BrandIcon from '@/components/shop/brand-icon';
import BrandReact from '@/components/shop/brand-react';
import BrandShopper from '@/components/shop/brand-shopper';
import Container from '@/components/shop/container';
import ZoneSelector from '@/components/shop/zone-selector';
import { dashboard, home, login, register } from '@/routes';
import { orders as accountOrders } from '@/routes/account';
import * as shop from '@/routes/shop';
import type { NavCategory } from '@/types/shop';

export default function StoreFooter() {
  const page = usePage();
  const currentYear = new Date().getFullYear();
  const footerCategories = (page.props.shop?.footer_categories ??
    []) as NavCategory[];
  const user = page.props.auth?.user;

  return (
    <footer
      aria-labelledby="footer-heading"
      className="border-t border-zinc-200 bg-linear-to-b from-zinc-50 to-white dark:border-white/10 dark:from-zinc-900/95 dark:to-zinc-950"
    >
      <h2 id="footer-heading" className="sr-only">
        Footer
      </h2>
      <Container>
        <div className="py-10 sm:py-20 lg:grid lg:grid-cols-2 lg:gap-10 lg:py-24">
          <div>
            <div className="max-w-sm">
              <Link href={home.url()}>
                <BrandIcon className="h-10 w-auto fill-current text-black dark:text-white" />
              </Link>
              <p className="mt-8 text-sm/6 text-zinc-600 dark:text-zinc-400">
                Build modern, scalable online stores. It includes essential
                features like product management, checkout, and order handling.
              </p>
            </div>

            <div className="mt-12">
              <ZoneSelector />
            </div>
          </div>

          <div className="mt-16 gap-8 space-y-6 sm:grid sm:grid-cols-3 sm:space-y-0 lg:col-span-1 lg:mt-0">
            <div>
              <h3 className="text-sm/6 font-semibold text-zinc-900 dark:text-white">
                Shop
              </h3>
              <ul role="list" className="mt-6 space-y-4">
                <li>
                  <Link
                    href={shop.index.url()}
                    className="text-sm/6 text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                  >
                    All Products
                  </Link>
                </li>
                <li>
                  <Link
                    href={shop.categories.url()}
                    className="text-sm/6 text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                  >
                    Categories
                  </Link>
                </li>
              </ul>
            </div>

            {footerCategories.length > 0 && (
              <div>
                <h3 className="text-sm/6 font-semibold text-zinc-900 dark:text-white">
                  Categories
                </h3>
                <ul role="list" className="mt-6 space-y-4">
                  {footerCategories.map((category) => (
                    <li key={category.id}>
                      <Link
                        href={shop.category.url({ category: category.slug })}
                        className="text-sm/6 text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                      >
                        {category.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <h3 className="text-sm/6 font-semibold text-zinc-900 dark:text-white">
                Account
              </h3>
              <ul role="list" className="mt-6 space-y-4">
                {user ? (
                  <>
                    <li>
                      <Link
                        href={dashboard.url()}
                        className="text-sm/6 text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                      >
                        My account
                      </Link>
                    </li>
                    <li>
                      <Link
                        href={accountOrders.url()}
                        className="text-sm/6 text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                      >
                        My orders
                      </Link>
                    </li>
                  </>
                ) : (
                  <>
                    <li>
                      <Link
                        href={login.url()}
                        className="text-sm/6 text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                      >
                        Log in
                      </Link>
                    </li>
                    <li>
                      <Link
                        href={register.url()}
                        className="text-sm/6 text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
                      >
                        Create account
                      </Link>
                    </li>
                  </>
                )}
              </ul>
            </div>
          </div>
        </div>

        <div className="justify-between border-t border-zinc-100 py-6 sm:flex sm:items-center lg:py-14 dark:border-zinc-800">
          <p className="text-sm text-zinc-500">
            © {currentYear} Shopper Labs, Inc. All rights reserved.
          </p>
          <a
            href="https://laravelshopper.dev"
            className="mt-2 inline-flex items-center gap-x-2 text-sm font-medium text-zinc-400 sm:mt-0"
            target="_blank"
            rel="noopener"
          >
            <span>Powered by</span>
            <BrandShopper className="size-5 opacity-45" />
            <span>&amp;</span>
            <BrandReact className="size-5 opacity-45" />
          </a>
        </div>
      </Container>
    </footer>
  );
}
