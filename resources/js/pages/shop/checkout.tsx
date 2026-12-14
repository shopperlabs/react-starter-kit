import { Head, router, useForm, usePage } from '@inertiajs/react';
import { Check, ChevronRight, Lock, ShoppingBag } from 'lucide-react';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import Card from '@/components/shop/card';
import Container from '@/components/shop/container';
import StripePaymentForm from '@/components/shop/stripe-payment-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useShop } from '@/hooks/use-shop';
import { formatMoney } from '@/lib/format';
import * as checkout from '@/routes/shop/checkout';
import type { Address, Cart, CartContext, DeliveryOption } from '@/types/shop';

type ShippingAddressForm = {
  first_name: string;
  last_name: string;
  street_address: string;
  street_address_plus: string;
  postal_code: string;
  city: string;
  state: string;
  phone_number: string;
  country_id: number | null;
};

type Props = {
  cart: Cart;
  cartContext: CartContext;
  savedAddresses: Address[];
  shippingAddress: ShippingAddressForm | null;
  deliveryOptions: DeliveryOption[];
  deliveryWarnings: string[];
  selectedDeliveryOption: string | null;
  paymentOptions: Array<{
    id: number;
    title: string;
    driver: string;
    logo?: string | null;
  }>;
  selectedPaymentMethod: number | null;
  step: 1 | 2 | 3;
  stripeData: {
    client_secret: string;
    publishable_key: string;
    return_url: string;
  } | null;
};

const steps = [
  { n: 1 as const, label: 'Shipping' },
  { n: 2 as const, label: 'Delivery' },
  { n: 3 as const, label: 'Payment' },
];

function subscribeToNothing(): () => void {
  return () => {};
}

function ShopCheckout(props: Props) {
  const { taxLabel, zone } = useShop();
  const currency = props.cart.currency_code;
  const { errors } = usePage().props;
  const step = props.step;

  const maxStep = useMemo<1 | 2 | 3>(() => {
    if (props.shippingAddress?.country_id == null) {
      return 1;
    }

    if (props.selectedDeliveryOption !== null) {
      return 3;
    }

    return 2;
  }, [props.selectedDeliveryOption, props.shippingAddress]);

  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(
    null,
  );

  const zoneCountries = props.cart.zone?.countries ?? [];
  const sessionCountry = zoneCountries.find(
    (country) => country.cca2 === zone?.country_code,
  );

  const addressForm = useForm<ShippingAddressForm>({
    first_name: props.shippingAddress?.first_name ?? '',
    last_name: props.shippingAddress?.last_name ?? '',
    street_address: props.shippingAddress?.street_address ?? '',
    street_address_plus: props.shippingAddress?.street_address_plus ?? '',
    postal_code: props.shippingAddress?.postal_code ?? '',
    city: props.shippingAddress?.city ?? '',
    state: props.shippingAddress?.state ?? '',
    phone_number: props.shippingAddress?.phone_number ?? '',
    country_id:
      props.shippingAddress?.country_id ??
      (sessionCountry ? Number(sessionCountry.id) : null),
  });

  const selectedCountry = zoneCountries.find(
    (country) => Number(country.id) === addressForm.data.country_id,
  );
  const addressErrors: Partial<Record<keyof ShippingAddressForm, string>> = {
    ...addressForm.errors,
    country_id: addressForm.errors.country_id ?? errors.country_id,
  };

  function fieldErrorProps(field: keyof ShippingAddressForm) {
    return addressErrors[field]
      ? { 'aria-invalid': true, 'aria-describedby': `${field}-error` }
      : {};
  }

  const shippingForm = useForm<{ shipping_option_id: string }>({
    shipping_option_id: props.selectedDeliveryOption ?? '',
  });

  const paymentForm = useForm<{ payment_method_id: number | null }>({
    payment_method_id: props.selectedPaymentMethod ?? null,
  });

  const selectedDelivery =
    props.deliveryOptions.find((o) => o.id === props.selectedDeliveryOption) ??
    null;
  const currentPaymentMethod =
    props.paymentOptions.find(
      (m) => m.id === paymentForm.data.payment_method_id,
    ) ?? null;
  const isStripeSelected = currentPaymentMethod?.driver === 'stripe';

  const [preparingStripe, setPreparingStripe] = useState(false);
  const hydrated = useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );

  useEffect(() => {
    const id = paymentForm.data.payment_method_id;

    if (!id) {
      return;
    }

    const method = props.paymentOptions.find((m) => m.id === id) ?? null;

    if (!method) {
      return;
    }

    if (method.driver === 'stripe' && !props.stripeData) {
      router.post(
        checkout.preparePayment.url(),
        { payment_method_id: id },
        {
          preserveScroll: true,
          onStart: () => setPreparingStripe(true),
          onFinish: () => setPreparingStripe(false),
        },
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentForm.data.payment_method_id]);

  const total = props.cartContext?.total ?? 0;

  function selectAddress(address: Address): void {
    setSelectedAddressId(address.id);
    addressForm.setData({
      first_name: address.first_name,
      last_name: address.last_name,
      street_address: address.street_address,
      street_address_plus: address.street_address_plus ?? '',
      postal_code: address.postal_code,
      city: address.city,
      state: address.state ?? '',
      phone_number: address.phone_number ?? '',
      country_id: address.country_id,
    });
  }

  function clearAddress(): void {
    setSelectedAddressId(null);
    addressForm.reset();
  }

  function goToStep(target: 1 | 2 | 3): void {
    if (target === step) {
      return;
    }

    if (target > maxStep) {
      return;
    }

    router.get(
      checkout.index.url(),
      { step: target },
      { preserveScroll: true, preserveState: false },
    );
  }

  function submitAddress(e: React.FormEvent): void {
    e.preventDefault();
    addressForm.post(checkout.shippingAddress.url(), { preserveScroll: true });
  }

  function submitShipping(e: React.FormEvent): void {
    e.preventDefault();
    shippingForm.post(checkout.shippingOption.url(), { preserveScroll: true });
  }

  function placeOrder(): void {
    paymentForm.post(checkout.placeOrder.url(), { preserveScroll: true });
  }

  function lineImage(line: Cart['lines'][number]): string | null {
    return (
      line.purchasable.thumbnail ?? line.purchasable.images?.[0]?.url ?? null
    );
  }

  function lineName(line: Cart['lines'][number]): string {
    return (line.purchasable as { name?: string })?.name ?? '';
  }

  return (
    <>
      <Head title="Checkout" />

      <Container className="py-8 sm:py-12">
        <h1 className="font-heading text-2xl font-bold text-zinc-900 dark:text-white">
          Checkout
        </h1>

        <nav className="mt-8 mb-10">
          <ol className="flex items-center gap-2">
            {steps.map((s, i) => (
              <li key={s.n} className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={s.n > maxStep}
                  className={[
                    'flex items-center gap-2 text-sm font-medium transition',
                    step === s.n
                      ? 'text-zinc-900 dark:text-white'
                      : maxStep > s.n
                        ? 'text-green-600'
                        : 'text-zinc-400 dark:text-zinc-500',
                  ].join(' ')}
                  onClick={() => goToStep(s.n)}
                >
                  <span
                    className={[
                      'flex size-7 items-center justify-center rounded-full text-xs font-bold',
                      step === s.n
                        ? 'bg-primary text-primary-foreground'
                        : step > s.n
                          ? 'bg-green-100 text-green-600'
                          : 'bg-zinc-100 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500',
                    ].join(' ')}
                  >
                    {step > s.n ? (
                      <Check className="size-4" aria-hidden="true" />
                    ) : (
                      s.n
                    )}
                  </span>
                  {s.label}
                </button>
                {i < steps.length - 1 && (
                  <ChevronRight
                    className="size-4 text-zinc-300 dark:text-zinc-600"
                    aria-hidden="true"
                  />
                )}
              </li>
            ))}
          </ol>
        </nav>

        <div className="lg:grid lg:grid-cols-12 lg:gap-x-12">
          <div className="lg:col-span-7">
            {step === 1 && (
              <>
                {props.savedAddresses.length > 0 && (
                  <div className="mb-8">
                    <h2 className="text-lg font-semibold text-zinc-900 dark:text-white">
                      Saved Addresses
                    </h2>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      {props.savedAddresses.map((address) => (
                        <button
                          key={address.id}
                          type="button"
                          className={[
                            'rounded-xl text-left transition',
                            selectedAddressId === address.id
                              ? 'ring-2 ring-primary'
                              : 'ring-1 ring-zinc-200 hover:ring-zinc-400 dark:ring-zinc-700 dark:hover:ring-zinc-500',
                          ].join(' ')}
                          onClick={() => selectAddress(address)}
                        >
                          <Card>
                            <p className="text-sm font-medium text-zinc-900 dark:text-white">
                              {address.first_name} {address.last_name}
                            </p>
                            <p className="mt-1 text-xs text-zinc-500">
                              {address.street_address}, {address.city}{' '}
                              {address.postal_code}
                            </p>
                            <p className="text-xs text-zinc-500">
                              {address.country?.name}
                            </p>
                            {address.shipping_default && (
                              <span className="mt-2 inline-flex items-center rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                                Default
                              </span>
                            )}
                          </Card>
                        </button>
                      ))}
                    </div>

                    {selectedAddressId && (
                      <button
                        type="button"
                        className="mt-3 text-sm text-zinc-500 underline transition hover:text-zinc-900 dark:hover:text-white"
                        onClick={clearAddress}
                      >
                        Use a new address instead
                      </button>
                    )}

                    <hr className="my-6 border-zinc-200/60 dark:border-zinc-700/60" />
                  </div>
                )}

                <form className="space-y-5" onSubmit={submitAddress}>
                  <h2 className="text-lg font-semibold text-zinc-900 dark:text-white">
                    Shipping Address
                  </h2>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="first_name">First name</Label>
                      <Input
                        id="first_name"
                        {...fieldErrorProps('first_name')}
                        value={addressForm.data.first_name}
                        onChange={(e) =>
                          addressForm.setData('first_name', e.target.value)
                        }
                      />
                      {addressErrors.first_name && (
                        <p
                          id="first_name-error"
                          className="text-xs text-red-600"
                        >
                          {addressErrors.first_name}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="last_name">Last name</Label>
                      <Input
                        id="last_name"
                        {...fieldErrorProps('last_name')}
                        value={addressForm.data.last_name}
                        onChange={(e) =>
                          addressForm.setData('last_name', e.target.value)
                        }
                      />
                      {addressErrors.last_name && (
                        <p
                          id="last_name-error"
                          className="text-xs text-red-600"
                        >
                          {addressErrors.last_name}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="street_address">Address</Label>
                    <Input
                      id="street_address"
                      {...fieldErrorProps('street_address')}
                      value={addressForm.data.street_address}
                      onChange={(e) =>
                        addressForm.setData('street_address', e.target.value)
                      }
                    />
                    {addressErrors.street_address && (
                      <p
                        id="street_address-error"
                        className="text-xs text-red-600"
                      >
                        {addressErrors.street_address}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="street_address_plus">
                      Apartment, suite, etc. (optional)
                    </Label>
                    <Input
                      id="street_address_plus"
                      {...fieldErrorProps('street_address_plus')}
                      value={addressForm.data.street_address_plus}
                      onChange={(e) =>
                        addressForm.setData(
                          'street_address_plus',
                          e.target.value,
                        )
                      }
                    />
                    {addressErrors.street_address_plus && (
                      <p
                        id="street_address_plus-error"
                        className="text-xs text-red-600"
                      >
                        {addressErrors.street_address_plus}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="city">City</Label>
                      <Input
                        id="city"
                        {...fieldErrorProps('city')}
                        value={addressForm.data.city}
                        onChange={(e) =>
                          addressForm.setData('city', e.target.value)
                        }
                      />
                      {addressErrors.city && (
                        <p id="city-error" className="text-xs text-red-600">
                          {addressErrors.city}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="postal_code">Postal code</Label>
                      <Input
                        id="postal_code"
                        {...fieldErrorProps('postal_code')}
                        value={addressForm.data.postal_code}
                        onChange={(e) =>
                          addressForm.setData('postal_code', e.target.value)
                        }
                      />
                      {addressErrors.postal_code && (
                        <p
                          id="postal_code-error"
                          className="text-xs text-red-600"
                        >
                          {addressErrors.postal_code}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="state">State / Province</Label>
                      <Input
                        id="state"
                        {...fieldErrorProps('state')}
                        value={addressForm.data.state}
                        onChange={(e) =>
                          addressForm.setData('state', e.target.value)
                        }
                      />
                      {addressErrors.state && (
                        <p id="state-error" className="text-xs text-red-600">
                          {addressErrors.state}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="country_id">Country</Label>
                      <Select
                        value={addressForm.data.country_id?.toString() ?? ''}
                        onValueChange={(v) =>
                          addressForm.setData(
                            'country_id',
                            v ? Number(v) : null,
                          )
                        }
                      >
                        <SelectTrigger
                          id="country_id"
                          {...fieldErrorProps('country_id')}
                          className="w-full"
                        >
                          <SelectValue placeholder="Select a country">
                            {selectedCountry?.name}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {zoneCountries.map((country) => (
                            <SelectItem
                              key={country.id}
                              value={country.id.toString()}
                            >
                              {country.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {addressErrors.country_id && (
                        <p
                          id="country_id-error"
                          className="text-xs text-red-600"
                        >
                          {addressErrors.country_id}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="phone_number">Phone (optional)</Label>
                    <Input
                      id="phone_number"
                      {...fieldErrorProps('phone_number')}
                      type="tel"
                      value={addressForm.data.phone_number}
                      onChange={(e) =>
                        addressForm.setData('phone_number', e.target.value)
                      }
                    />
                    {addressErrors.phone_number && (
                      <p
                        id="phone_number-error"
                        className="text-xs text-red-600"
                      >
                        {addressErrors.phone_number}
                      </p>
                    )}
                  </div>

                  <div className="flex">
                    <Button type="submit" disabled={addressForm.processing}>
                      Continue to Delivery
                    </Button>
                  </div>
                </form>
              </>
            )}

            {step === 2 &&
              (props.deliveryOptions.length === 0 ? (
                <div>
                  <div className="flex items-center gap-4 rounded-xl border border-zinc-200 p-4 dark:border-zinc-700">
                    <ShoppingBag
                      className="size-5 text-zinc-400"
                      aria-hidden="true"
                    />
                    <p className="text-sm text-zinc-600 dark:text-zinc-400">
                      No delivery option available for your address.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="mt-4 text-sm text-zinc-500 transition hover:text-zinc-900 dark:hover:text-white"
                    onClick={() => goToStep(1)}
                  >
                    ← Return to shipping
                  </button>
                </div>
              ) : (
                <form className="space-y-5" onSubmit={submitShipping}>
                  <h2 className="text-lg font-semibold text-zinc-900 dark:text-white">
                    Delivery Method
                  </h2>
                  {shippingForm.errors.shipping_option_id && (
                    <p className="text-xs text-red-600">
                      {shippingForm.errors.shipping_option_id}
                    </p>
                  )}
                  {props.deliveryWarnings.map((warning) => (
                    <p key={warning} className="text-xs text-amber-600">
                      {warning}
                    </p>
                  ))}

                  <div className="flex flex-col gap-3">
                    {props.deliveryOptions.map((option) => (
                      <label
                        key={option.id}
                        className={[
                          'flex cursor-pointer items-center justify-between gap-4 rounded-xl p-4 transition',
                          shippingForm.data.shipping_option_id === option.id
                            ? 'ring-2 ring-primary'
                            : 'ring-1 ring-zinc-200 hover:ring-zinc-300 dark:ring-zinc-700',
                        ].join(' ')}
                      >
                        <input
                          type="radio"
                          name="shipping_option_id"
                          value={option.id}
                          checked={
                            shippingForm.data.shipping_option_id === option.id
                          }
                          onChange={() =>
                            shippingForm.setData(
                              'shipping_option_id',
                              option.id,
                            )
                          }
                          className="sr-only"
                        />
                        <div className="flex items-start gap-3">
                          {option.carrier_logo && (
                            <img
                              src={option.carrier_logo}
                              alt={option.carrier_name ?? ''}
                              className="mt-0.5 size-6 rounded-full object-cover"
                            />
                          )}
                          <div className="flex flex-col">
                            <span className="font-heading text-sm font-medium text-zinc-900 dark:text-white">
                              {option.name}
                            </span>
                            {option.estimated_days ? (
                              <span className="text-sm text-zinc-500">
                                {option.estimated_days} days delivery
                              </span>
                            ) : option.description ? (
                              <span className="text-sm text-zinc-500">
                                {option.description}
                              </span>
                            ) : null}
                          </div>
                        </div>
                        <span className="text-sm font-medium text-zinc-900 dark:text-white">
                          {formatMoney(option.amount, option.currency)}
                        </span>
                      </label>
                    ))}
                  </div>

                  <div className="flex">
                    <Button
                      type="submit"
                      disabled={
                        !shippingForm.data.shipping_option_id ||
                        shippingForm.processing
                      }
                    >
                      Continue to Payment
                    </Button>
                  </div>
                </form>
              ))}

            {step === 3 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-lg font-semibold text-zinc-900 dark:text-white">
                    Payment Method
                  </h2>
                  <p className="text-sm text-zinc-500">
                    All transactions are secure and encrypted.
                  </p>
                </div>

                {[errors.payment_method_id, errors.payment, errors.order]
                  .filter(Boolean)
                  .map((message) => (
                    <p key={message} className="text-sm text-red-600">
                      {message}
                    </p>
                  ))}

                {props.paymentOptions.length === 0 ? (
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">
                    No payment methods available for your region.
                  </p>
                ) : (
                  <>
                    <div className="flex flex-col gap-1">
                      {props.paymentOptions.map((method) => {
                        const selected =
                          paymentForm.data.payment_method_id === method.id;

                        return (
                          <label
                            key={method.id}
                            className={[
                              'group flex cursor-pointer items-center justify-between gap-6 rounded-lg px-3 py-3 transition',
                              selected
                                ? 'bg-zinc-100 dark:bg-zinc-800'
                                : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40',
                            ].join(' ')}
                          >
                            <div className="flex items-center gap-3">
                              <span
                                className={[
                                  'inline-flex size-4 items-center justify-center rounded-full border-2 transition',
                                  selected
                                    ? 'border-primary'
                                    : 'border-zinc-300 dark:border-zinc-600',
                                ].join(' ')}
                              >
                                {selected && (
                                  <span className="size-2 rounded-full bg-primary" />
                                )}
                              </span>
                              <input
                                type="radio"
                                name="payment_method_id"
                                value={method.id}
                                checked={selected}
                                onChange={() =>
                                  paymentForm.setData(
                                    'payment_method_id',
                                    method.id,
                                  )
                                }
                                className="sr-only"
                              />
                              <span className="text-sm font-medium text-zinc-900 dark:text-white">
                                {method.title}
                              </span>
                            </div>
                            {method.logo && (
                              <img
                                src={method.logo}
                                alt={method.title}
                                className="h-5 w-auto object-cover"
                              />
                            )}
                          </label>
                        );
                      })}
                    </div>

                    {isStripeSelected && props.stripeData && (
                      <div className="space-y-4 pt-2">
                        <div className="flex items-center gap-3">
                          <h3 className="text-xs font-medium tracking-wider text-zinc-500 uppercase">
                            Card details
                          </h3>
                          <span className="h-px flex-1 bg-zinc-200 dark:bg-zinc-700" />
                        </div>

                        {hydrated && (
                          <StripePaymentForm
                            key={props.stripeData.client_secret}
                            clientSecret={props.stripeData.client_secret}
                            publishableKey={props.stripeData.publishable_key}
                            returnUrl={props.stripeData.return_url}
                            total={total}
                            currency={currency}
                          />
                        )}
                      </div>
                    )}

                    {currentPaymentMethod && !isStripeSelected && (
                      <div className="flex flex-col gap-3 border-t border-zinc-200 pt-5 dark:border-zinc-700">
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex flex-col">
                            <span className="text-xs text-zinc-500">
                              Total {taxLabel}
                            </span>
                            <span className="text-lg font-semibold text-zinc-900 dark:text-white">
                              {formatMoney(total, currency)}
                            </span>
                          </div>
                          <Button
                            type="button"
                            disabled={paymentForm.processing}
                            onClick={placeOrder}
                          >
                            {paymentForm.processing
                              ? 'Processing...'
                              : 'Place my order'}
                          </Button>
                        </div>
                        <p className="inline-flex items-center gap-1.5 text-xs text-zinc-500">
                          <Lock className="size-3" aria-hidden="true" />
                          Secure &amp; encrypted
                        </p>
                      </div>
                    )}

                    {isStripeSelected &&
                      !props.stripeData &&
                      preparingStripe && (
                        <div className="flex items-center gap-2 pt-3 text-sm text-zinc-500">
                          <span className="inline-block size-4 animate-spin rounded-full border-2 border-zinc-300 border-t-zinc-900 dark:border-zinc-700 dark:border-t-white" />
                          Preparing secure payment form...
                        </div>
                      )}
                  </>
                )}
              </div>
            )}
          </div>

          <div className="mt-8 lg:col-span-5 lg:mt-0">
            <Card className="p-6">
              <h2 className="font-heading text-lg font-semibold text-zinc-900 dark:text-white">
                Order Summary
              </h2>

              {props.cart && (
                <ul
                  role="list"
                  className="mt-4 divide-y divide-zinc-200 dark:divide-zinc-700"
                >
                  {props.cart.lines.map((line) => (
                    <li key={line.id} className="flex gap-3 py-3">
                      <div className="size-14 shrink-0 overflow-hidden rounded-lg bg-zinc-100 dark:bg-zinc-800">
                        {lineImage(line) && (
                          <img
                            src={lineImage(line)!}
                            alt={lineName(line)}
                            className="size-full object-cover"
                          />
                        )}
                      </div>
                      <div className="flex flex-1 justify-between">
                        <div>
                          <p className="text-sm font-medium text-zinc-900 dark:text-white">
                            {lineName(line)}
                          </p>
                          <p className="text-xs text-zinc-500">
                            Qty: {line.quantity}
                          </p>
                        </div>
                        <p className="text-sm font-medium text-zinc-900 dark:text-white">
                          {formatMoney(
                            line.unit_price_amount * line.quantity,
                            currency,
                          )}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <dl className="mt-4 space-y-3 border-t border-zinc-200 pt-4 text-sm text-zinc-500 dark:border-zinc-700">
                <div className="flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-700">
                  <dt>Tax</dt>
                  <dd className="text-base text-zinc-900 dark:text-white">
                    {formatMoney(props.cartContext?.taxTotal ?? 0, currency)}
                  </dd>
                </div>

                <div className="flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-700">
                  <dt>Delivery</dt>
                  <dd className="text-base text-zinc-900 dark:text-white">
                    {selectedDelivery
                      ? selectedDelivery.amount > 0
                        ? formatMoney(
                            selectedDelivery.amount,
                            selectedDelivery.currency,
                          )
                        : 'Free'
                      : 'Calculated at next step'}
                  </dd>
                </div>

                {props.cartContext && props.cartContext.discountTotal > 0 && (
                  <div className="flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-700">
                    <dt>Discount</dt>
                    <dd className="text-emerald-600">
                      −{formatMoney(props.cartContext.discountTotal, currency)}
                    </dd>
                  </div>
                )}

                <div className="flex items-center justify-between pt-1">
                  <dt className="text-base font-semibold text-zinc-900 dark:text-white">
                    Total {taxLabel}
                  </dt>
                  <dd className="text-base font-semibold text-zinc-900 dark:text-white">
                    {formatMoney(total, currency)}
                  </dd>
                </div>
              </dl>
            </Card>
          </div>
        </div>
      </Container>
    </>
  );
}

export default ShopCheckout;
