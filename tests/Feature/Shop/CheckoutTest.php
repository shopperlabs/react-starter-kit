<?php

declare(strict_types=1);

use App\Actions\Checkout\CompleteCheckout;
use App\Actions\GetCountriesByZone;
use App\Exceptions\CheckoutException;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Sleep;
use Inertia\Testing\AssertableInertia;
use Shopper\Cart\CartManager;
use Shopper\Cart\Exceptions\CartCompletedException;
use Shopper\Core\Events\Orders\OrderCreated;
use Shopper\Core\Models\Carrier;
use Shopper\Core\Models\Country;
use Shopper\Core\Models\Currency;
use Shopper\Core\Models\Order;
use Shopper\Core\Models\OrderItem;
use Shopper\Core\Models\PaymentMethod;
use Shopper\Core\Models\Zone;
use Shopper\Payment\Models\PaymentTransaction;
use Shopper\Shipping\DataTransferObjects\Address;
use Shopper\Shipping\DataTransferObjects\ShippingRate;
use Shopper\Shipping\Drivers\Driver;
use Shopper\Shipping\Facades\Shipping;

it('places an order from the cart with the delivery and payment frozen on it', function (): void {
    $optionId = "main-carrier:{$this->option->public_id}";

    $this->post(route('shop.checkout.shipping-address'), [
        'first_name' => 'John',
        'last_name' => 'Doe',
        'street_address' => '1 Main Street',
        'postal_code' => '10001',
        'city' => 'New York',
    ])->assertRedirect(route('shop.checkout.index', ['step' => 2]));

    $this->get(route('shop.checkout.index'))
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('shop/checkout')
            ->where('step', 2)
            ->where('deliveryOptions.0.id', $optionId));

    $this->post(route('shop.checkout.shipping-option'), ['shipping_option_id' => $optionId])
        ->assertRedirect(route('shop.checkout.index', ['step' => 3]));

    $this->post(route('shop.checkout.place-order'), ['payment_method_id' => $this->paymentMethod->id])
        ->assertSessionHasNoErrors()
        ->assertRedirectContains('/checkout/success/');

    $order = Order::query()->sole();

    expect($order->price_amount)->toBe(5700)
        ->and($order->shipping_amount)->toBe(700)
        ->and($order->shipping_option_id)->toBe($this->option->id)
        ->and($order->payment_method_id)->toBe($this->paymentMethod->id)
        ->and($order->email)->toBe($this->user->email)
        ->and($order->shippingAddress->city)->toBe('New York')
        ->and($this->cart->refresh()->order_id)->toBe($order->id)
        ->and(PaymentTransaction::query()->where('order_id', $order->id)->count())->toBe(1);
});

it('shows the carrier the order was placed with after its option moved to another carrier', function (): void {
    $order = Order::factory()->create([
        'customer_id' => $this->user->id,
        'currency_code' => 'USD',
        'shipping_option_id' => $this->option->id,
        'shipping_carrier_id' => $this->option->carrier_id,
        'shipping_amount' => 700,
        'price_amount' => 3200,
    ]);
    $this->option->update(['carrier_id' => Carrier::factory()->create(['name' => 'Other Carrier'])->id]);

    $this->get(route('account.orders.show', $order))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('account/order-show')
            ->where('order.shipping_carrier.name', 'Main Carrier'));
});

it('keeps the private order fields out of the customer pages', function (): void {
    $carrier = Carrier::factory()->create(['name' => 'Private Carrier', 'driver' => 'live', 'metadata' => ['account' => 'internal']]);
    $order = Order::factory()->create([
        'customer_id' => $this->user->id,
        'currency_code' => 'USD',
        'shipping_amount' => 700,
        'price_amount' => 3200,
        'shipping_carrier_id' => $carrier->id,
        'notes' => 'Suspected fraud',
        'metadata' => json_encode(['risk' => 'high']),
    ]);
    OrderItem::factory()->create(['order_id' => $order->id, 'metadata' => ['cost' => 1200]]);

    $this->get(route('account.orders'))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('orders.data.0.id', $order->id)
            ->missing('orders.data.0.notes')
            ->missing('orders.data.0.metadata')
            ->has('orders.data.0.items.0')
            ->missing('orders.data.0.items.0.metadata'));

    $this->get(route('account.orders.show', $order))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('order.id', $order->id)
            ->missing('order.notes')
            ->missing('order.metadata')
            ->where('order.shipping_carrier.name', 'Private Carrier')
            ->missing('order.shipping_carrier.driver')
            ->missing('order.shipping_carrier.metadata')
            ->has('order.items.0')
            ->missing('order.items.0.metadata'));
});

it('freezes the service name of a live carrier rate on the order', function (): void {
    Shipping::extend('live', fn (): Driver => new class extends Driver
    {
        public function code(): string
        {
            return 'live';
        }

        public function name(): string
        {
            return 'Live';
        }

        public function isConfigured(): bool
        {
            return true;
        }

        public function calculateRates(Address $from, Address $to, array $packages): Collection
        {
            return collect([new ShippingRate('03', 'UPS Ground', 900, 'USD', 'live')]);
        }
    });
    $ups = Carrier::factory()->create(['name' => 'UPS', 'slug' => 'ups', 'driver' => 'live', 'is_enabled' => true]);
    $this->zone->carriers()->attach($ups);

    $this->post(route('shop.checkout.shipping-address'), [
        'first_name' => 'John',
        'last_name' => 'Doe',
        'street_address' => '1 Main Street',
        'postal_code' => '10001',
        'city' => 'New York',
    ]);
    $this->post(route('shop.checkout.shipping-option'), ['shipping_option_id' => 'ups:03'])
        ->assertSessionHasNoErrors();
    $this->post(route('shop.checkout.place-order'), ['payment_method_id' => $this->paymentMethod->id])
        ->assertSessionHasNoErrors();

    expect(Order::query()->sole())
        ->shipping_carrier_id->toBe($ups->id)
        ->shipping_option_id->toBeNull()
        ->shipping_amount->toBe(900)
        ->shipping_service_name->toBe('UPS Ground');
});

it('ships to the country the customer chose within the cart zone', function (): void {
    $germany = Country::factory()->create(['cca2' => 'DE', 'name' => 'Germany']);
    $this->zone->countries()->attach($germany);

    $this->post(route('shop.checkout.shipping-address'), [
        'first_name' => 'Hans',
        'last_name' => 'Muller',
        'street_address' => 'Unter den Linden 1',
        'postal_code' => '10117',
        'city' => 'Berlin',
        'country_id' => $germany->id,
    ])->assertSessionHasNoErrors();

    expect($this->cart->refresh()->shippingAddress()->country_id)->toBe($germany->id);
});

it('refuses a shipping country outside the cart zone', function (): void {
    $france = Country::factory()->create(['cca2' => 'FR', 'name' => 'France']);

    $this->post(route('shop.checkout.shipping-address'), [
        'first_name' => 'Jean',
        'last_name' => 'Dupont',
        'street_address' => '1 rue de Rivoli',
        'postal_code' => '75001',
        'city' => 'Paris',
        'country_id' => $france->id,
    ])->assertSessionHasErrors('country_id');

    expect($this->cart->refresh()->shippingAddress())->toBeNull();
});

it('opens the checkout on the address step after the cart moved to another zone', function (): void {
    $eur = Currency::query()->firstOrCreate(['code' => 'EUR'], ['name' => 'Euro', 'symbol' => '€', 'format' => '1.234,56 €']);
    $france = Country::factory()->create(['cca2' => 'FR', 'name' => 'France']);
    Zone::factory()->create(['is_enabled' => true, 'currency_id' => $eur->id])->countries()->attach($france);
    GetCountriesByZone::flush();
    $this->product->prices()->create(['amount' => 2300, 'currency_id' => $eur->id]);
    prepareCartForPayment($this->cart, $this->paymentMethod);

    $this->patch(route('shop.zone.update'), ['country_code' => 'FR']);

    $this->get(route('shop.checkout.index'))
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('step', 1)
            ->where('shippingAddress.street_address', '1 Main Street')
            ->where('shippingAddress.country_id', null)
            ->where('deliveryOptions', []));
});

it('sends the customer back to the address step when it is outside the cart zone', function (string $route, Closure $payload): void {
    $cart = prepareCartForPayment($this->cart, $this->paymentMethod);
    $cart->shippingAddress()->update(['country_id' => Country::factory()->create(['cca2' => 'FR', 'name' => 'France'])->id]);

    $this->post(route($route), $payload->call($this))
        ->assertRedirect(route('shop.checkout.index', ['step' => 1]))
        ->assertSessionHasErrors('country_id');

    expect(Order::query()->count())->toBe(0)
        ->and($cart->refresh()->shipping_amount)->toBe(700);
})->with([
    'place order' => ['shop.checkout.place-order', fn (): array => ['payment_method_id' => $this->paymentMethod->id]],
    'delivery option' => ['shop.checkout.shipping-option', fn (): array => ['shipping_option_id' => "main-carrier:{$this->option->public_id}"]],
]);

it('refuses the order when the address country was removed from the zone', function (): void {
    prepareCartForPayment($this->cart, $this->paymentMethod);
    $this->zone->countries()->detach($this->country);

    $this->post(route('shop.checkout.place-order'), ['payment_method_id' => $this->paymentMethod->id])
        ->assertRedirect(route('shop.checkout.index', ['step' => 1]))
        ->assertSessionHasErrors('country_id');

    expect(Order::query()->count())->toBe(0);

    $this->get(route('shop.checkout.index', ['step' => 3]))
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('step', 1)
            ->where('shippingAddress.country_id', null)
            ->where('deliveryOptions', []));
});

it('refuses an address without country when the session country is outside the cart zone', function (): void {
    $canada = Country::factory()->create(['cca2' => 'CA', 'name' => 'Canada']);
    Zone::factory()->create(['is_enabled' => true, 'currency_id' => $this->zone->currency_id])->countries()->attach($canada);
    GetCountriesByZone::flush();
    session()->put('zone_country_code', 'CA');

    $this->post(route('shop.checkout.shipping-address'), [
        'first_name' => 'John',
        'last_name' => 'Doe',
        'street_address' => '1 Main Street',
        'postal_code' => 'H2X 1Y4',
        'city' => 'Montreal',
    ])->assertSessionHasErrors('country_id');

    expect($this->cart->refresh()->shippingAddress())->toBeNull();
});

it('sends the customer to the orders when the cart was completed by another request', function (): void {
    Exceptions::fake();
    $cart = prepareCartForPayment($this->cart, $this->paymentMethod);
    Event::listen('eloquent.retrieved: '.PaymentMethod::class, fn () => $cart->newQuery()->whereKey($cart->id)->update(['completed_at' => now()]));

    $this->post(route('shop.checkout.place-order'), ['payment_method_id' => $this->paymentMethod->id])
        ->assertRedirect(route('account.orders'))
        ->assertInertiaFlash('toast', ['type' => 'success', 'message' => __('Your order has already been placed.')]);

    Exceptions::assertNotReported(CartCompletedException::class);
});

it('keeps the customer on the address step when the address is incomplete', function (): void {
    $this->post(route('shop.checkout.shipping-address'), [
        'first_name' => '',
        'phone_number' => str_repeat('9', 30),
    ])->assertSessionHasErrors(['first_name', 'phone_number']);

    expect($this->cart->refresh()->shippingAddress())->toBeNull();
});

it('refuses a delivery option that is not offered', function (): void {
    prepareCartForPayment($this->cart, $this->paymentMethod);

    $this->post(route('shop.checkout.shipping-option'), ['shipping_option_id' => 'main-carrier:unknown'])
        ->assertSessionHasErrors('shipping_option_id');
});

it('refuses to complete a cart without a payment method', function (): void {
    resolve(CompleteCheckout::class)->handle($this->cart);
})->throws(CheckoutException::class);

it('refuses a payment method that does not belong to the cart zone', function (): void {
    $foreign = PaymentMethod::factory()->create(['is_enabled' => true, 'driver' => 'manual']);
    $foreign->zones()->attach(Zone::factory()->create(['is_enabled' => true]));

    resolve(CompleteCheckout::class)->handle(prepareCartForPayment($this->cart, $foreign));
})->throws(CheckoutException::class, 'The selected payment method is not available');

it('refuses a delivery option that is no longer offered', function (): void {
    $cart = prepareCartForPayment($this->cart, $this->paymentMethod);
    $this->option->update(['is_enabled' => false]);

    resolve(CompleteCheckout::class)->handle($cart);
})->throws(CheckoutException::class, 'no longer available');

it('refuses a delivery price that went up since it was chosen', function (): void {
    $cart = prepareCartForPayment($this->cart, $this->paymentMethod);
    $this->option->update(['price' => 1500]);

    resolve(CompleteCheckout::class)->handle($cart);
})->throws(CheckoutException::class, 'delivery price changed');

it('refuses to sell more than the stock', function (): void {
    $cart = prepareCartForPayment($this->cart, $this->paymentMethod);
    $this->product->mutateStock($this->inventory->id, -99);

    resolve(CompleteCheckout::class)->handle($cart);
})->throws(CheckoutException::class, 'stock');

it('refuses a cart whose prices changed', function (): void {
    $cart = prepareCartForPayment($this->cart, $this->paymentMethod);
    $this->product->prices()->update(['amount' => 3000]);

    resolve(CompleteCheckout::class)->handle($cart);
})->throws(CheckoutException::class, 'price of an item in your cart has changed');

it('asks to retry when the order is placed while the cart is being updated', function (): void {
    Sleep::fake(syncWithCarbon: true);
    $cart = prepareCartForPayment($this->cart, $this->paymentMethod);
    Cache::lock("cart:payment-session:{$cart->public_id}", 180)->get();

    $this->post(route('shop.checkout.place-order'), ['payment_method_id' => $this->paymentMethod->id])
        ->assertRedirect()
        ->assertInertiaFlash('toast', ['type' => 'error', 'message' => __('Your cart is being updated, please try again in a moment.')]);

    expect(Order::query()->count())->toBe(0);
});

it('tells the customer the order is being processed when another request holds the cart', function (): void {
    Sleep::fake(syncWithCarbon: true);
    $cart = prepareCartForPayment($this->cart, $this->paymentMethod);
    $cart->update(['email' => 'previous@example.com']);
    Event::listen('eloquent.updated: '.$cart::class, fn () => Cache::lock("cart:payment-session:{$cart->public_id}", 180)->get());

    $this->post(route('shop.checkout.place-order'), ['payment_method_id' => $this->paymentMethod->id])
        ->assertSessionHasErrors(['order' => __('Your order is being processed, please check your orders in a moment.')]);

    expect(Order::query()->count())->toBe(0);
});

it('limits payment attempts to ten a minute', function (string $route): void {
    foreach (range(1, 10) as $attempt) {
        $this->post(route($route))->assertSessionHasErrors('payment_method_id');
    }

    $this->post(route($route))->assertTooManyRequests();
})->with(['shop.checkout.place-order', 'shop.checkout.prepare-payment']);

it('keeps a separate attempt budget for each storefront action', function (): void {
    foreach (range(1, 10) as $attempt) {
        $this->post(route('shop.cart.add'), ['product_id' => 0]);
    }

    $this->post(route('shop.checkout.place-order'))->assertSessionHasErrors('payment_method_id');

    foreach (range(1, 9) as $attempt) {
        $this->post(route('shop.checkout.place-order'));
    }

    $this->post(route('shop.checkout.prepare-payment'))->assertSessionHasErrors('payment_method_id');
});

it('shows the checkout error to the customer instead of failing', function (): void {
    prepareCartForPayment($this->cart, $this->paymentMethod);
    $this->product->mutateStock($this->inventory->id, -99);

    $this->post(route('shop.checkout.place-order'), ['payment_method_id' => $this->paymentMethod->id])
        ->assertSessionHasErrors('order');

    expect(Order::query()->count())->toBe(0);
});

it('shows the order when a listener fails after the order was created', function (): void {
    Exceptions::fake();
    Event::listen(OrderCreated::class, fn () => throw new RuntimeException('Listener failed'));
    prepareCartForPayment($this->cart, $this->paymentMethod);

    $response = $this->post(route('shop.checkout.place-order'), ['payment_method_id' => $this->paymentMethod->id]);
    $order = Order::query()->sole();

    $response->assertSessionHasNoErrors()
        ->assertRedirect(route('shop.checkout.success', ['order' => $order]));

    expect(PaymentTransaction::query()->where('order_id', $order->id)->count())->toBe(1);

    Exceptions::assertReported(fn (RuntimeException $exception): bool => $exception->getMessage() === 'Listener failed');
});

it('does not create a second order for the same cart', function (): void {
    $cart = prepareCartForPayment($this->cart, $this->paymentMethod);

    $first = resolve(CompleteCheckout::class)->handle($cart);
    $second = resolve(CompleteCheckout::class)->handle($cart->refresh());

    expect($second->id)->toBe($first->id)
        ->and(Order::query()->count())->toBe(1);
});

it('adopts the guest cart when the customer logs in', function (): void {
    Auth::logout();
    $guestCart = cartSession();
    resolve(CartManager::class)->add($guestCart, $this->product, 1);

    Auth::login($this->user);

    expect($guestCart->refresh()->customer_id)->toBe($this->user->id);
});

it('hides the confirmation page of another customer order', function (): void {
    $order = resolve(CompleteCheckout::class)->handle(prepareCartForPayment($this->cart, $this->paymentMethod));

    $this->actingAs(User::factory()->create())
        ->get(route('shop.checkout.success', $order))
        ->assertForbidden();
});

it('sends the customer back to the cart when it is empty', function (): void {
    resolve(CartManager::class)->clear($this->cart);

    $this->get(route('shop.checkout.index'))->assertRedirect(route('shop.cart'));
});
