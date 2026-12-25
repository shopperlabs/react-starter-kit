<p>
  <a href="https://github.com/shopperlabs/shopper/blob/2.x/CONTRIBUTING.md">
    <img src="https://img.shields.io/badge/PRs-welcome-brightgreen.svg?style=flat" alt="PRs welcome!" />
  </a>
  <a href="https://laravelshopper.dev/discord">
    <img src="https://img.shields.io/badge/chat-on%20discord-7289DA.svg" alt="Discord Chat" />
  </a>
  <a href="https://twitter.com/intent/follow?screen_name=laravelshopper">
    <img src="https://img.shields.io/twitter/follow/laravelshopper.svg?label=Follow%20@laravelshopper" alt="Follow @laravelshopper" />
  </a>
</p>

# Shopper React Starter Kit

A complete, production-ready storefront for [Shopper](https://laravelshopper.dev), built with **Inertia**, **React 19**, **shadcn/ui** and **Tailwind CSS v4**.

## Features

### Storefront

- **Home page** with featured products, collections and category browsing
- **Product catalog** with search, category filtering and sorting
- **Product detail** with variant selection (color, size), image gallery and related products
- **Collection & category pages** with pagination
- **Full-text search** across name, description and SKU

### Cart & Checkout

- **Shopping cart** with quantity management, promotion codes and real-time totals
- **Multi-step checkout** (Shipping address, Delivery options, Payment)
- **Saved addresses** selection and new address form
- **Carrier rate calculation** with real shipping providers
- **Stripe payment** integration with Payment Element
- **Order confirmation** page

### Customer Account

- **Dashboard** with quick links to orders, addresses and profile
- **Order history** with status tracking (payment, shipping)
- **Order detail** with item breakdown and shipping info
- **Address management** (add, edit, delete, set defaults)
- **Profile settings** (name, email, gender)
- **Security settings** (password, two-factor authentication)

### Multi-Currency & Zones

- **Zone selector** for country-based pricing and currency
- **Automatic currency** switching based on selected zone
- **Tax-inclusive/exclusive** labels per zone

### UI & Accessibility

- **Dark mode** support on all pages
- **Responsive design** (mobile-first with Tailwind breakpoints)
- **shadcn/ui components** (buttons, inputs, dialogs, dropdowns, select)
- **ARIA labels** and screen reader support
- **Keyboard navigation** on all interactive elements

### Type Safety

- **TypeScript** end-to-end with strict mode
- **Wayfinder** for typed route helpers in React components
- **TypeScript Transformer** generating types from PHP DTOs
- **@shopperlabs/shopper-types** for shared domain types (Address, Cart, Order, Product, enums)

## Requirements

- PHP ^8.3
- Laravel ^12.77 or ^13.46
- Shopper ^3.0

For Shopper 2.x, use the [`v1.1.2` release](https://github.com/shopperlabs/react-starter-kit/tree/v1.1.2).

## Installation

### On a new Shopper project

```bash
php artisan shopper:kit:install shopperlabs/react-starter-kit
```

### On an existing project

We recommend creating a new git branch before installing:

```bash
git checkout -b storefront
php artisan shopper:kit:install shopperlabs/react-starter-kit
```

The installer will:

1. Copy storefront files (Inertia pages, components, routes, models, actions)
2. Install required Composer dependencies (Inertia, Fortify, Wayfinder, TypeScript Transformer, Stripe)
3. Run database migrations
4. Create the storage symlink
5. Install npm dependencies and build assets

## Configuration

### Stripe

Add your keys to `.env`, then enable the Stripe payment method in the Shopper admin for each zone:

```dotenv
PAYMENT_STRIPE_ENABLED=true
STRIPE_SECRET_KEY=sk_test_...
STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_CAPTURE_METHOD=manual
```

Point a Stripe webhook endpoint to `https://your-store.test/webhooks/stripe` with the `payment_intent.amount_capturable_updated`, `payment_intent.succeeded`, `payment_intent.payment_failed`, `payment_intent.canceled`, `refund.created` and `refund.updated` events. Locally, forward events with:

```bash
stripe listen --forward-to your-store.test/webhooks/stripe
```

### Scheduler and queue worker

Shopper reconciles pending payments and releases abandoned orders on a schedule, and the reconciliation dispatches queued jobs. In production, run both:

```bash
* * * * * php /path/to/artisan schedule:run >> /dev/null 2>&1
php artisan queue:work
```

## What's Included

```
app/
├── Actions/           # Business logic (cart, checkout, products)
├── Concerns/          # Shared validation traits, InteractsWithStorefrontMedia
├── DTO/               # Data transfer objects (price, address, zone)
├── Exceptions/        # CheckoutException, safe to show to the customer
├── Http/
│   ├── Controllers/   # Shop, Account, Settings, Stripe return and payment webhooks
│   └── Middleware/    # HandleInertiaRequests
├── Models/            # Extended Shopper models (Product, Category, Channel)
├── Providers/         # Fortify, TypeScript Transformer service providers
└── Traits/            # Product pricing trait

resources/
├── css/               # Tailwind entrypoint
└── js/
    ├── components/    # shadcn/ui + storefront components
    ├── hooks/         # useCart, useShop, useStripeElements, useAppearance
    ├── layouts/       # Storefront, account, settings, auth layouts
    ├── lib/           # format, stripe, utils
    ├── pages/         # Inertia pages (shop, account, settings, auth, dashboard)
    └── types/         # Shop, auth, navigation, generated PHP types

routes/
├── web.php            # Storefront, checkout and account routes
├── settings.php       # Profile and security routes
└── webhooks.php       # Payment provider webhooks, outside the web middleware

tests/
├── Feature/Auth/      # Authentication tests
├── Feature/Settings/  # Profile and security tests
├── Feature/Shop/      # Storefront, cart, checkout and Stripe checkout tests
└── Feature/           # Dashboard test
```

## Customization

This is a starter kit, not a theme. Once installed, the code belongs to you. You can modify, delete or reorganize anything.

### Models

Product, Category, Channel and ProductVariant models extend Shopper's base models. Add your own methods, scopes or relationships directly. The `InteractsWithStorefrontMedia` trait appends `thumbnail` and `images` to every JSON response.

### Pages and components

All pages use shadcn/ui and Tailwind CSS. Edit any `.tsx` file under `resources/js/pages/` to change layouts or content. UI primitives live in `resources/js/components/ui/`.

### Checkout Flow

Addresses, delivery option, payment method and payment session are stored on the cart, so the checkout survives a refresh and the order is built from the cart. The steps are Actions in `app/Actions/Checkout/`:

- `FetchDeliveryRates`: shipping rates for the cart zone and address
- `FetchPaymentMethods`: payment methods enabled for the zone
- `BuildShippingPackages`: package dimensions from the cart lines
- `CreatePaymentSession`: opens or resumes the provider payment for the current cart total
- `CompleteCheckout`: turns the cart into an order. It is idempotent, re-quotes the delivery option and refuses a payment session that no longer matches the total

With Stripe, the order is created when Stripe sends the customer back (`StripeReturnController`). If the checkout refuses the order (stock, price, promotion, payment method or quantity), the payment is cancelled or refunded. Any other failure keeps the payment on the cart and tells the customer the order is being processed; `shopper:payments:reconcile` reports payments left without an order.

## Dependencies

| Package | Version | Purpose |
|---------|---------|---------|
| inertiajs/inertia-laravel | ^3.0 | Inertia adapter |
| laravel/fortify | ^1.37 | Authentication backend |
| laravel/wayfinder | ^0.1.14 | Typed route helpers |
| spatie/laravel-typescript-transformer | ^3.2 | PHP to TypeScript types |
| shopper/stripe | ^3.0 | Stripe payment driver |

## License

MIT
