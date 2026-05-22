import type { ReactNode } from 'react';
import StoreFooter from '@/layouts/storefront/store-footer';
import StoreHeader from '@/layouts/storefront/store-header';

export default function StorefrontLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-white font-sans antialiased dark:bg-zinc-900">
      <StoreHeader />

      <main className="flex-1">{children}</main>

      <StoreFooter />
    </div>
  );
}
