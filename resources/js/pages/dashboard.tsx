import { Head, Link, usePage } from '@inertiajs/react';
import { MapPin, ShoppingBag, User } from 'lucide-react';
import Card from '@/components/shop/card';
import {
  addresses as accountAddresses,
  orders as accountOrders,
} from '@/routes/account';
import * as profile from '@/routes/profile';

export default function Dashboard() {
  const page = usePage();
  const user = page.props.auth.user as {
    first_name?: string;
    name?: string;
  } | null;
  const firstName = user?.first_name ?? user?.name ?? '';

  return (
    <>
      <Head title="Dashboard" />

      <h1 className="font-heading text-2xl font-bold text-zinc-900 dark:text-white">
        Welcome back{firstName && `, ${firstName}`}
      </h1>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <Link href={accountOrders.url()} className="block">
          <Card className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800">
              <ShoppingBag
                className="size-5 text-zinc-600 dark:text-zinc-400"
                aria-hidden="true"
              />
            </div>
            <div>
              <p className="text-sm font-medium text-zinc-900 dark:text-white">
                Orders
              </p>
              <p className="text-xs text-zinc-500">View your order history</p>
            </div>
          </Card>
        </Link>

        <Link href={accountAddresses.url()} className="block">
          <Card className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800">
              <MapPin
                className="size-5 text-zinc-600 dark:text-zinc-400"
                aria-hidden="true"
              />
            </div>
            <div>
              <p className="text-sm font-medium text-zinc-900 dark:text-white">
                Addresses
              </p>
              <p className="text-xs text-zinc-500">Manage your addresses</p>
            </div>
          </Card>
        </Link>

        <Link href={profile.edit.url()} className="block">
          <Card className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800">
              <User
                className="size-5 text-zinc-600 dark:text-zinc-400"
                aria-hidden="true"
              />
            </div>
            <div>
              <p className="text-sm font-medium text-zinc-900 dark:text-white">
                Profile
              </p>
              <p className="text-xs text-zinc-500">Manage your account</p>
            </div>
          </Card>
        </Link>
      </div>
    </>
  );
}
