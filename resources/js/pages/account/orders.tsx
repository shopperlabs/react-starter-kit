import { Head, Link, router } from '@inertiajs/react';
import { ShoppingBag } from 'lucide-react';
import OrderStatusBadge from '@/components/account/order-status-badge';
import { Button } from '@/components/ui/button';
import { formatMoney } from '@/lib/format';
import { orders as accountOrders } from '@/routes/account';
import { show as ordersShow } from '@/routes/account/orders';
import * as shop from '@/routes/shop';

type OrderItem = {
  id: number;
  name: string;
  sku: string | null;
  quantity: number;
  unit_price_amount: number;
  product?: {
    slug?: string;
    thumbnail?: string | null;
    images?: Array<{ url: string }>;
  } | null;
};

type Address = {
  street_address?: string | null;
  street_address_plus?: string | null;
  city?: string | null;
  postal_code?: string | null;
  country_name?: string | null;
};

type Order = {
  id: number;
  number: string;
  created_at: string;
  updated_at: string;
  price_amount: number;
  currency_code: string;
  status: string;
  payment_status: string;
  shipping_status: string;
  shipping_address: Address | null;
  items: OrderItem[];
};

type Paginated<T> = {
  data: T[];
  total: number;
  current_page: number;
  last_page: number;
  links: Array<{ url: string | null; label: string; active: boolean }>;
};

type Props = {
  orders: Paginated<Order>;
  filters: { tab: string };
};

const tabs = [
  { value: 'all', label: 'Orders' },
  { value: 'not-shipped', label: 'Not Yet Shipped' },
  { value: 'cancelled', label: 'Cancelled Orders' },
];

function formatDate(value: string, format: 'short' | 'long' = 'long'): string {
  const date = new Date(value);
  return format === 'short'
    ? date.toLocaleDateString('en-US', { month: 'short', day: '2-digit' })
    : date.toLocaleDateString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
      });
}

function itemThumbnail(item: OrderItem): string | null {
  return item.product?.thumbnail ?? item.product?.images?.[0]?.url ?? null;
}

function shippingLabel(order: Order): string {
  const date = formatDate(order.updated_at, 'short');
  if (order.shipping_status === 'delivered') return `Delivered ${date}`;
  if (
    order.shipping_status === 'shipped' ||
    order.shipping_status === 'partially_shipped'
  )
    return `Shipped ${date}`;
  if (
    order.shipping_status === 'returned' ||
    order.shipping_status === 'partially_returned'
  )
    return 'Returned';
  if (order.status === 'cancelled') return 'Cancelled';
  if (order.status === 'completed') return `Completed ${date}`;
  return 'Processing';
}

function AccountOrders({ orders, filters }: Props) {
  const activeTab = filters.tab || 'all';

  const changeTab = (value: string): void => {
    router.get(
      accountOrders.url(),
      { tab: value },
      { preserveScroll: true, preserveState: true, replace: true },
    );
  };

  return (
    <>
      <Head title="Your Orders" />

      <div className="flex items-center gap-3">
        <h1 className="font-heading text-2xl font-bold text-zinc-900 dark:text-white">
          Your Orders
        </h1>
        {orders.total > 0 && (
          <span className="inline-flex items-center justify-center rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
            {orders.total}
          </span>
        )}
      </div>

      <div className="mt-6 flex items-center justify-between">
        <div className="flex items-center gap-1 rounded-lg border border-zinc-200 p-1 dark:border-zinc-700">
          {tabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              className={[
                'rounded-md px-3 py-1.5 text-sm font-medium transition',
                activeTab === tab.value
                  ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white',
              ].join(' ')}
              onClick={() => changeTab(tab.value)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {!orders.data.length ? (
        <div className="mt-12 flex flex-col items-center justify-center text-center">
          <ShoppingBag
            className="size-12 text-zinc-300 dark:text-zinc-600"
            aria-hidden="true"
          />
          <h3 className="mt-4 text-sm font-medium text-zinc-900 dark:text-white">
            No orders found
          </h3>
          <p className="mt-1 text-sm text-zinc-500">
            Your orders will appear here once you make a purchase.
          </p>
          <Link href={shop.index.url()} className="mt-6">
            <Button>Start Shopping</Button>
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-6 space-y-6">
            {orders.data.map((order) => (
              <div
                key={order.id}
                className="overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-700"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-200 bg-zinc-50 px-5 py-4 dark:border-zinc-700 dark:bg-zinc-800/50">
                  <div className="flex flex-wrap items-center gap-8 text-sm">
                    <div>
                      <dt className="text-xs text-zinc-500">Order placed</dt>
                      <dd className="mt-0.5 font-medium text-zinc-900 dark:text-white">
                        {formatDate(order.created_at)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-zinc-500">Total</dt>
                      <dd className="mt-0.5 font-medium text-zinc-900 dark:text-white">
                        {formatMoney(order.price_amount, order.currency_code)}
                      </dd>
                    </div>
                    {order.shipping_address && (
                      <div className="max-w-xs">
                        <dt className="text-xs text-zinc-500">Ship to</dt>
                        <dd className="mt-0.5 font-medium text-zinc-900 dark:text-white">
                          <span>{order.shipping_address.street_address}</span>
                          <span className="text-xs font-normal text-zinc-700">
                            {order.shipping_address.postal_code && (
                              <span>{order.shipping_address.postal_code} </span>
                            )}
                            {order.shipping_address.city && (
                              <span>{order.shipping_address.city}</span>
                            )}
                            {order.shipping_address.country_name && (
                              <span>
                                , {order.shipping_address.country_name}
                              </span>
                            )}
                          </span>
                        </dd>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1.5 text-sm">
                    <span className="font-medium text-zinc-900 dark:text-white">
                      Order #{order.number}
                    </span>
                    <Link
                      href={ordersShow.url(order.id)}
                      className="text-sm font-medium text-zinc-900 hover:underline dark:text-white"
                    >
                      View order details
                    </Link>
                  </div>
                </div>

                <div className="px-5 py-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <h3 className="font-heading text-base font-semibold text-zinc-900 dark:text-white">
                      {shippingLabel(order)}
                    </h3>
                    {order.status === 'cancelled' ? (
                      <OrderStatusBadge status={order.status} type="order" />
                    ) : (
                      <>
                        <OrderStatusBadge
                          status={order.payment_status}
                          type="payment"
                        />
                        <OrderStatusBadge
                          status={order.shipping_status}
                          type="shipping"
                        />
                      </>
                    )}
                  </div>

                  <div className="mt-4 space-y-4">
                    {order.items.map((item) => (
                      <div key={item.id} className="flex gap-4">
                        <div className="size-24 shrink-0 overflow-hidden rounded-lg bg-zinc-100 ring-1 ring-zinc-200 dark:bg-zinc-800 dark:ring-zinc-700">
                          {itemThumbnail(item) && (
                            <img
                              src={itemThumbnail(item)!}
                              alt={item.name}
                              loading="lazy"
                              className="size-full object-cover object-center"
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          {item.product?.slug ? (
                            <Link
                              href={shop.product.url({
                                product: item.product.slug,
                              })}
                              className="font-heading line-clamp-2 text-sm font-medium text-zinc-900 hover:underline dark:text-white"
                            >
                              {item.name}
                            </Link>
                          ) : (
                            <p className="font-heading line-clamp-2 text-sm font-medium text-zinc-900 dark:text-white">
                              {item.name}
                            </p>
                          )}
                          {item.sku && (
                            <p className="mt-0.5 text-xs text-zinc-500">
                              SKU: {item.sku}
                            </p>
                          )}
                          <p className="mt-1 text-sm text-zinc-500">
                            Qty: {item.quantity} ·{' '}
                            {formatMoney(
                              item.unit_price_amount,
                              order.currency_code,
                            )}
                          </p>
                        </div>
                        <p className="shrink-0 text-sm font-medium text-zinc-900 dark:text-white">
                          {formatMoney(
                            item.unit_price_amount * item.quantity,
                            order.currency_code,
                          )}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {orders.last_page > 1 && (
            <nav
              className="mt-8 flex justify-center gap-1"
              aria-label="Pagination"
            >
              {orders.links.map((link) => (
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
                  dangerouslySetInnerHTML={{
                    __html: link.label,
                  }}
                />
              ))}
            </nav>
          )}
        </>
      )}
    </>
  );
}

export default AccountOrders;
