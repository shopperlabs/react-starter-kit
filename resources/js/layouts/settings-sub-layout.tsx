import { Link, usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import * as appearance from '@/routes/appearance';
import * as profile from '@/routes/profile';
import * as security from '@/routes/security';

type Item = { href: string; label: string };

export default function SettingsSubLayout({
  children,
}: {
  children: ReactNode;
}) {
  const page = usePage();
  const path = (page.url ?? '').split('?')[0];

  const items: Item[] = [
    { href: profile.edit.url(), label: 'Profile' },
    { href: security.edit.url(), label: 'Security' },
    { href: appearance.edit.url(), label: 'Appearance' },
  ];

  const isActive = (item: Item): boolean => path.startsWith(item.href);

  return (
    <section className="w-full">
      <div className="relative mb-6 w-full">
        <h1 className="font-heading text-2xl font-bold text-zinc-900 dark:text-white">
          Settings
        </h1>
        <p className="mt-1 mb-6 text-base text-zinc-500">
          Manage your profile and account settings
        </p>
        <hr className="border-zinc-200/60 dark:border-zinc-700/60" />
      </div>

      <div className="flex items-start max-md:flex-col">
        <div className="me-10 w-full pb-4 md:w-[220px]">
          <nav className="flex flex-col gap-1" aria-label="Settings">
            {items.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={[
                  'rounded-md px-3 py-2 text-sm transition',
                  isActive(item)
                    ? 'bg-zinc-100 font-medium text-zinc-900 dark:bg-zinc-800 dark:text-white'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white',
                ].join(' ')}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <hr className="border-zinc-200/60 md:hidden dark:border-zinc-700/60" />

        <div className="flex-1 self-stretch max-md:pt-6">{children}</div>
      </div>
    </section>
  );
}
