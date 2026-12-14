import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { Minus, Plus, ShoppingBag } from 'lucide-react';
import Container from '@/components/shop/container';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCart } from '@/hooks/use-cart';
import { useShop } from '@/hooks/use-shop';
import { formatMoney } from '@/lib/format';
import * as shop from '@/routes/shop';
import * as coupon from '@/routes/shop/cart/coupon';
import * as checkout from '@/routes/shop/checkout';
import type { Cart, CartContext, Product } from '@/types/shop';

type Props = {
  cart: Cart | null;
  cartContext: CartContext | null;
};

function ShopCart({ cart, cartContext }: Props) {
  const page = usePage();
  const { taxLabel } = useShop();
  const cartActions = useCart();
  const couponForm = useForm({ coupon_code: '' });
  const codes = (cart?.promotions ?? []).filter(
    (promotion) => promotion.source === 'code' && promotion.code,
  );

  function applyCoupon(e: React.FormEvent): void {
    e.preventDefault();
    couponForm.post(coupon.apply.url(), {
      preserveScroll: true,
      onSuccess: () => couponForm.reset(),
    });
  }

  function removeCoupon(code: string): void {
    router.delete(coupon.remove.url({ code }), { preserveScroll: true });
  }

  function productSlug(
    purchasable: Cart['lines'][number]['purchasable'],
  ): string | null {
    if ('slug' in purchasable && purchasable.slug) {
      return purchasable.slug;
    }

    if (
      'product' in purchasable &&
      (purchasable as { product?: Product }).product?.slug
    ) {
      return (purchasable as { product: Product }).product.slug;
    }

    return null;
  }

  function confirmClear(): void {
    if (window.confirm('Are you sure you want to clear your cart?')) {
      cartActions.clear();
    }
  }

  const user = page.props.auth?.user;

  return (
    <>
      <Head title="Cart" />

      <Container className="py-8 sm:py-12">
        <h1 className="font-heading text-2xl font-bold text-zinc-900 dark:text-white">
          Shopping Cart
        </h1>

        {page.props.errors.order && (
          <p role="alert" className="mt-6 text-sm text-red-600">
            {page.props.errors.order}
          </p>
        )}

        {!cart || !cart.lines.length ? (
          <div className="mt-16 flex flex-col items-center justify-center text-center">
            <ShoppingBag
              className="size-16 text-zinc-300 dark:text-zinc-600"
              aria-hidden="true"
            />
            <h2 className="mt-4 text-lg font-semibold text-zinc-900 dark:text-white">
              Your cart is empty
            </h2>
            <p className="mt-1 text-sm text-zinc-500">
              Start shopping to add items to your cart.
            </p>
            <Link href={shop.index.url()} className="mt-6">
              <Button>Continue Shopping</Button>
            </Link>
          </div>
        ) : (
          <div className="mt-8 lg:grid lg:grid-cols-12 lg:gap-x-12">
            <div className="lg:col-span-7">
              {page.props.errors.cart && (
                <p className="mb-4 text-sm text-red-600">
                  {page.props.errors.cart}
                </p>
              )}

              <ul
                role="list"
                className="divide-y divide-zinc-200 dark:divide-zinc-700"
              >
                {cart.lines.map((line) => {
                  const slug = productSlug(line.purchasable);
                  const name =
                    'name' in line.purchasable
                      ? (line.purchasable as { name: string }).name
                      : '';
                  const image =
                    line.purchasable.thumbnail ??
                    line.purchasable.images?.[0]?.url ??
                    null;

                  return (
                    <li key={line.id} className="flex gap-4 py-6">
                      <div className="size-20 shrink-0 overflow-hidden rounded-lg bg-zinc-100 sm:size-24 dark:bg-zinc-800">
                        {image && (
                          <img
                            src={image}
                            alt={name}
                            className="size-full object-cover object-center"
                          />
                        )}
                      </div>

                      <div className="flex flex-1 flex-col justify-between">
                        <div className="flex justify-between gap-3">
                          <div>
                            <h3 className="text-sm font-medium text-zinc-900 dark:text-white">
                              {slug ? (
                                <Link
                                  href={shop.product.url({ product: slug })}
                                  className="hover:underline"
                                >
                                  {name}
                                </Link>
                              ) : (
                                name
                              )}
                            </h3>
                            <p className="mt-0.5 text-sm text-zinc-500">
                              {formatMoney(
                                line.unit_price_amount,
                                cart.currency_code,
                              )}
                            </p>
                          </div>
                          <p className="text-sm font-medium text-zinc-900 dark:text-white">
                            {formatMoney(
                              line.unit_price_amount * line.quantity,
                              cart.currency_code,
                            )}
                          </p>
                        </div>

                        <div className="mt-2 flex items-center justify-between">
                          <div className="flex items-center rounded-lg border border-zinc-300 dark:border-zinc-600">
                            <button
                              type="button"
                              className="px-2 py-1 text-zinc-500 hover:text-zinc-900 disabled:opacity-40 dark:hover:text-white"
                              disabled={line.quantity <= 1}
                              aria-label="Decrease"
                              onClick={() =>
                                cartActions.update(line.id, line.quantity - 1)
                              }
                            >
                              <Minus className="size-3" aria-hidden="true" />
                            </button>
                            <span className="min-w-6 text-center text-xs font-medium text-zinc-900 dark:text-white">
                              {line.quantity}
                            </span>
                            <button
                              type="button"
                              className="px-2 py-1 text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                              aria-label="Increase"
                              onClick={() =>
                                cartActions.update(line.id, line.quantity + 1)
                              }
                            >
                              <Plus className="size-3" aria-hidden="true" />
                            </button>
                          </div>

                          <button
                            type="button"
                            className="text-sm text-red-500 transition hover:text-red-700"
                            onClick={() => cartActions.remove(line.id)}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="mt-4 flex items-center justify-between border-t border-zinc-200 pt-4 dark:border-zinc-700">
                <Link
                  href={shop.index.url()}
                  className="text-sm text-zinc-500 transition hover:text-zinc-900 dark:hover:text-white"
                >
                  ← Continue Shopping
                </Link>
                <button
                  type="button"
                  className="text-sm text-red-500 transition hover:text-red-700"
                  onClick={confirmClear}
                >
                  Clear Cart
                </button>
              </div>
            </div>

            <div className="mt-8 lg:col-span-5 lg:mt-0">
              <div className="rounded-2xl bg-zinc-50 p-6 dark:bg-zinc-800/50">
                <h2 className="text-lg font-semibold text-zinc-900 dark:text-white">
                  Order Summary
                </h2>

                <dl className="mt-6 space-y-3 text-sm text-zinc-500">
                  <div className="flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-700">
                    <dt>Tax</dt>
                    <dd className="text-base text-zinc-900 dark:text-white">
                      {formatMoney(
                        cartContext?.taxTotal ?? 0,
                        cart.currency_code,
                      )}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-700">
                    <dt>Delivery</dt>
                    <dd>Calculated at checkout</dd>
                  </div>

                  {cartContext && cartContext.discountTotal > 0 && (
                    <div className="flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-700">
                      <dt>Discount</dt>
                      <dd className="text-emerald-600">
                        −
                        {formatMoney(
                          cartContext.discountTotal,
                          cart.currency_code,
                        )}
                      </dd>
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-1">
                    <dt className="text-base font-semibold text-zinc-900 dark:text-white">
                      Subtotal {taxLabel}
                    </dt>
                    <dd className="text-base font-semibold text-zinc-900 dark:text-white">
                      {formatMoney(
                        cartContext?.subtotal ?? 0,
                        cart.currency_code,
                      )}
                    </dd>
                  </div>
                </dl>

                <form
                  className="mt-6 flex items-start gap-2"
                  onSubmit={applyCoupon}
                >
                  <div className="flex-1">
                    <Input
                      aria-label="Promotion code"
                      placeholder="Promotion code"
                      value={couponForm.data.coupon_code}
                      onChange={(e) =>
                        couponForm.setData('coupon_code', e.target.value)
                      }
                    />
                    {couponForm.errors.coupon_code && (
                      <p className="mt-1 text-xs text-red-600">
                        {couponForm.errors.coupon_code}
                      </p>
                    )}
                  </div>
                  <Button
                    type="submit"
                    variant="outline"
                    disabled={couponForm.processing}
                  >
                    Apply
                  </Button>
                </form>

                {codes.map((promotion) => (
                  <div
                    key={promotion.code}
                    className="mt-3 flex items-center justify-between text-sm"
                  >
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
                      {promotion.code}
                    </span>
                    <button
                      type="button"
                      className="text-zinc-500 underline hover:text-zinc-900 dark:hover:text-white"
                      onClick={() => removeCoupon(promotion.code!)}
                    >
                      Remove
                    </button>
                  </div>
                ))}

                <div className="mt-6">
                  <Link href={checkout.index.url()} className="block">
                    <Button className="w-full">
                      {user ? 'Proceed to checkout' : 'Sign in to checkout'}
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </Container>
    </>
  );
}

export default ShopCart;
