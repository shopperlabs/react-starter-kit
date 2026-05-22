import { Link, usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import Container from '@/components/shop/container';
import { dashboard, logout } from '@/routes';
import {
  addresses as accountAddresses,
  orders as accountOrders,
} from '@/routes/account';
import * as profile from '@/routes/profile';

type NavItem = { href: string; label: string; exact?: boolean };

export default function AccountLayout({ children }: { children: ReactNode }) {
  const page = usePage();
  const path = (page.url ?? '').split('?')[0];

  const items: NavItem[] = [
    { href: dashboard.url(), label: 'Overview', exact: true },
    { href: accountOrders.url(), label: 'Orders' },
    { href: accountAddresses.url(), label: 'Addresses' },
    { href: profile.edit.url(), label: 'Profile' },
  ];

  const isActive = (item: NavItem): boolean =>
    item.exact ? path === item.href : path.startsWith(item.href);

  return (
    <Container className="py-10 sm:py-16 lg:py-24">
      <div className="grid grid-cols-1 lg:grid-cols-5 lg:gap-x-12">
        <div className="lg:col-span-1">
          <h2 className="font-heading hidden text-xl/6 font-medium text-zinc-900 lg:block dark:text-white">
            My account
          </h2>

          <nav
            role="navigation"
            className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6 lg:hidden"
          >
            {items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={[
                  'inline-block text-sm hover:underline hover:decoration-2',
                  isActive(item)
                    ? 'font-medium text-zinc-900 dark:text-white'
                    : 'text-zinc-500',
                ].join(' ')}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <nav
            role="navigation"
            className="mt-10 hidden flex-col space-y-4 lg:flex"
          >
            {items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={[
                  'inline-block text-sm hover:underline hover:decoration-2',
                  isActive(item)
                    ? 'font-medium text-zinc-900 dark:text-white'
                    : 'text-zinc-500',
                ].join(' ')}
              >
                {item.label}
              </Link>
            ))}

            <form method="POST" action={logout.url()}>
              <button
                type="submit"
                className="text-sm text-red-600 transition hover:text-red-800 dark:text-red-400 dark:hover:text-red-300"
              >
                Log out
              </button>
            </form>
          </nav>
        </div>

        <div className="lg:col-span-4">{children}</div>
      </div>
    </Container>
  );
}
