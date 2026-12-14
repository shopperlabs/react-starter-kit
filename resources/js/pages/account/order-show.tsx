import { Head, Link } from '@inertiajs/react';
import OrderStatusBadge from '@/components/account/order-status-badge';
import Card from '@/components/shop/card';
import { formatMoney } from '@/lib/format';
import { dashboard } from '@/routes';
import { orders as accountOrders } from '@/routes/account';
import * as shop from '@/routes/shop';
import { OrderStatus } from '@/types/shop';
import type { PaymentStatus, ShippingStatus } from '@/types/shop';

type OrderCarrier = {
  name: string;
};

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
  full_name?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  street_address?: string | null;
  street_address_plus?: string | null;
  city: string;
  postal_code: string;
  country?: { name?: string } | null;
  country_name?: string | null;
};

type Order = {
  id: number;
  number: string;
  created_at: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  shipping_status: ShippingStatus;
  price_amount: number;
  tax_amount: number | null;
  currency_code: string;
  shipping_amount: number | null;
  items: OrderItem[];
  shipping_address: Address | null;
  shipping_carrier?: OrderCarrier | null;
};

function thumbnail(item: OrderItem): string | null {
  return item.product?.thumbnail ?? item.product?.images?.[0]?.url ?? null;
}

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function AccountOrderShow({ order }: { order: Order }) {
  const shippingPrice = order.shipping_amount ?? 0;
  const itemsTotal =
    order.price_amount - (order.tax_amount ?? 0) - shippingPrice;

  return (
    <>
      <Head title={`Order ${order.number}`} />

      <nav className="flex items-center gap-2 text-sm text-zinc-500">
        <Link
          href={dashboard.url()}
          className="hover:text-zinc-900 dark:hover:text-white"
        >
          Account
        </Link>
        <span>/</span>
        <Link
          href={accountOrders.url()}
          className="hover:text-zinc-900 dark:hover:text-white"
        >
          Orders
        </Link>
        <span>/</span>
        <span className="text-zinc-900 dark:text-white">Order details</span>
      </nav>

      <div className="mt-6">
        <h1 className="font-heading text-2xl font-bold text-zinc-900 dark:text-white">
          Order details
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Ordered on {formatDate(order.created_at)}
          <span className="mx-2">|</span>
          Order #{order.number}
        </p>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {order.status === OrderStatus.CANCELLED ? (
          <OrderStatusBadge status={order.status} type="order" />
        ) : (
          <>
            <OrderStatusBadge status={order.payment_status} type="payment" />
            <OrderStatusBadge status={order.shipping_status} type="shipping" />
          </>
        )}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        {order.shipping_address && (
          <div>
            <Card>
              <h3 className="font-heading text-sm font-semibold text-zinc-900 dark:text-white">
                Shipping address
              </h3>
              <address className="mt-3 text-sm text-zinc-500 not-italic">
                <p className="font-medium text-zinc-900 dark:text-white">
                  {order.shipping_address.full_name ??
                    `${order.shipping_address.first_name ?? ''} ${order.shipping_address.last_name ?? ''}`.trim()}
                </p>
                <p>{order.shipping_address.street_address}</p>
                {order.shipping_address.street_address_plus && (
                  <p>{order.shipping_address.street_address_plus}</p>
                )}
                <p>
                  {order.shipping_address.city}{' '}
                  {order.shipping_address.postal_code}
                </p>
                {(order.shipping_address.country?.name ||
                  order.shipping_address.country_name) && (
                  <p>
                    {order.shipping_address.country?.name ??
                      order.shipping_address.country_name}
                  </p>
                )}
              </address>
            </Card>
          </div>
        )}

        <div className="lg:col-span-2">
          <Card>
            <h3 className="font-heading text-sm font-semibold text-zinc-900 dark:text-white">
              Order summary
            </h3>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-zinc-500">Items</dt>
                <dd className="text-zinc-900 dark:text-white">
                  {formatMoney(itemsTotal, order.currency_code)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-zinc-500">
                  Delivery
                  {order.shipping_carrier && (
                    <span className="text-zinc-400">
                      {' '}
                      ({order.shipping_carrier.name})
                    </span>
                  )}
                </dt>
                <dd className="text-zinc-900 dark:text-white">
                  {shippingPrice > 0
                    ? formatMoney(shippingPrice, order.currency_code)
                    : 'Free'}
                </dd>
              </div>
              {(order.tax_amount ?? 0) > 0 && (
                <div className="flex justify-between">
                  <dt className="text-zinc-500">Tax</dt>
                  <dd className="text-zinc-900 dark:text-white">
                    {formatMoney(order.tax_amount!, order.currency_code)}
                  </dd>
                </div>
              )}
              <div className="flex justify-between border-t border-zinc-200 pt-2 dark:border-zinc-700">
                <dt className="font-semibold text-zinc-900 dark:text-white">
                  Total
                </dt>
                <dd className="font-semibold text-zinc-900 dark:text-white">
                  {formatMoney(order.price_amount, order.currency_code)}
                </dd>
              </div>
            </dl>
          </Card>
        </div>
      </div>

      <div className="mt-8 overflow-hidden">
        <Card className="p-0!">
          <div className="divide-y divide-zinc-200 dark:divide-white/10">
            {order.items.map((item) => (
              <div key={item.id} className="flex gap-4 px-5 py-4">
                <div className="size-24 shrink-0 overflow-hidden rounded-lg bg-zinc-100 ring-1 ring-zinc-200 dark:bg-zinc-800 dark:ring-zinc-700">
                  {thumbnail(item) && (
                    <img
                      src={thumbnail(item)!}
                      alt={item.name}
                      loading="lazy"
                      className="size-full object-cover object-center"
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  {item.product?.slug ? (
                    <Link
                      href={shop.product.url({ product: item.product.slug })}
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
                    {formatMoney(item.unit_price_amount, order.currency_code)}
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
        </Card>
      </div>
    </>
  );
}

export default AccountOrderShow;
