<?php

declare(strict_types=1);

use App\Actions\GetCountriesByZone;
use App\Actions\ZoneSessionManager;
use App\Models\Product;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Sleep;
use Inertia\Testing\AssertableInertia;
use Shopper\Cart\CartManager;
use Shopper\Cart\CartSessionManager;
use Shopper\Cart\Models\Cart as CartModel;
use Shopper\Core\Contracts\Priceable;
use Shopper\Core\Contracts\PriceResolver;
use Shopper\Core\Models\Country;
use Shopper\Core\Models\Currency;
use Shopper\Core\Models\Discount;
use Shopper\Core\Models\TaxRate;
use Shopper\Core\Models\TaxZone;
use Shopper\Core\Models\Zone;
use Shopper\Core\Pricing\CatalogPriceResolver;
use Shopper\Core\Pricing\PricingContext;
use Shopper\Core\Pricing\ResolvedPrice;

it('updates, removes and clears cart lines', function (): void {
    $line = $this->cart->lines()->sole();

    $this->patch(route('shop.cart.update', $line->id), ['quantity' => 3])->assertSessionHasNoErrors();

    expect($line->refresh()->quantity)->toBe(3);

    $this->delete(route('shop.cart.destroy', $line->id));

    expect($this->cart->lines()->count())->toBe(0);
});

it('warns instead of failing when the quantity exceeds the stock', function (): void {
    $line = $this->cart->lines()->sole();

    $this->product->mutateStock($this->inventory->id, -98);

    $this->patch(route('shop.cart.update', $line->id), ['quantity' => 3])->assertSessionHasErrors('cart');

    expect($line->refresh()->quantity)->toBe(2);
});

it('asks to retry when the cart is being updated by another request', function (): void {
    Exceptions::fake();
    Sleep::fake(syncWithCarbon: true);
    Cache::lock("cart:payment-session:{$this->cart->public_id}", 180)->get();
    $line = $this->cart->lines()->sole();

    $this->patch(route('shop.cart.update', $line->id), ['quantity' => 3])
        ->assertRedirect()
        ->assertInertiaFlash('toast', ['type' => 'error', 'message' => __('Your cart is being updated, please try again in a moment.')]);

    expect($line->refresh()->quantity)->toBe(2);

    Exceptions::assertNotReported(LockTimeoutException::class);
});

it('exposes the cart totals to the page', function (): void {
    $this->get(route('shop.cart'))
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('shop/cart')
            ->where('cartContext.total', 5000)
            ->missing('cart.payment_session'));
});

it('applies a valid coupon and removes it', function (): void {
    Discount::factory()->create([
        'code' => 'WELCOME10',
        'is_active' => true,
        'type' => 'percentage',
        'value' => 10,
        'apply_to' => 'order',
        'min_required' => 'none',
        'eligibility' => 'everyone',
    ]);

    $this->post(route('shop.cart.coupon.apply'), ['coupon_code' => 'WELCOME10'])->assertSessionHasNoErrors();

    expect($this->cart->promotions()->where('code', 'WELCOME10')->exists())->toBeTrue();

    $this->get(route('shop.cart'))
        ->assertInertia(fn (AssertableInertia $page) => $page->where('cart.promotions.0.code', 'WELCOME10'));

    $this->delete(route('shop.cart.coupon.remove', 'WELCOME10'));

    expect($this->cart->promotions()->where('code', 'WELCOME10')->exists())->toBeFalse();
});

it('answers the same way for unknown and inactive coupons', function (): void {
    Discount::factory()->create(['code' => 'EXPIRED', 'is_active' => false]);

    $message = ['coupon_code' => __('This code is not valid for your cart.')];

    $this->post(route('shop.cart.coupon.apply'), ['coupon_code' => 'NOPE'])->assertSessionHasErrors($message);
    $this->post(route('shop.cart.coupon.apply'), ['coupon_code' => 'EXPIRED'])->assertSessionHasErrors($message);

    expect($this->cart->promotions()->count())->toBe(0);
});

it('throttles coupon attempts', function (): void {
    foreach (range(1, 5) as $attempt) {
        $this->post(route('shop.cart.coupon.apply'), ['coupon_code' => 'GUESS']);
    }

    $this->post(route('shop.cart.coupon.apply'), ['coupon_code' => 'GUESS'])
        ->assertSessionHasErrors(['coupon_code' => __('Too many attempts. Please try again in a minute.')]);
});

it('re-prices the cart and resets the payment choice when the zone changes', function (): void {
    $eur = Currency::query()->firstOrCreate(['code' => 'EUR'], ['name' => 'Euro', 'symbol' => '€', 'format' => '1.234,56 €']);
    $france = Country::factory()->create(['cca2' => 'FR', 'name' => 'France']);
    $europe = Zone::factory()->create(['is_enabled' => true, 'currency_id' => $eur->id]);
    $europe->countries()->attach($france);
    GetCountriesByZone::flush();
    $this->product->prices()->create(['amount' => 2300, 'currency_id' => $eur->id]);

    $cart = prepareCartForPayment($this->cart, $this->paymentMethod);

    $this->patch(route('shop.zone.update'), ['country_code' => 'FR']);

    $cart->refresh();

    expect($cart->zone_id)->toBe($europe->id)
        ->and($cart->currency_code)->toBe('EUR')
        ->and($cart->payment_method_id)->toBeNull()
        ->and($cart->shipping_option_id)->toBeNull()
        ->and($cart->lines()->sole()->unit_price_amount)->toBe(2300)
        ->and(ZoneSessionManager::getSession()->currencyCode)->toBe('EUR');
});

it('empties the cart into the new currency when a line has no price there', function (): void {
    $eur = Currency::query()->firstOrCreate(['code' => 'EUR'], ['name' => 'Euro', 'symbol' => '€', 'format' => '1.234,56 €']);
    $france = Country::factory()->create(['cca2' => 'FR', 'name' => 'France']);
    $europe = Zone::factory()->create(['is_enabled' => true, 'currency_id' => $eur->id]);
    $europe->countries()->attach($france);
    GetCountriesByZone::flush();
    $this->product->prices()->create(['amount' => 2300, 'currency_id' => $eur->id]);
    $other = Product::factory()->standard()->publish()->create();
    $other->prices()->create(['amount' => 1000, 'currency_id' => $this->zone->currency_id]);
    $other->mutateStock($this->inventory->id, 10);
    resolve(CartManager::class)->add($this->cart, $other->refresh(), 1);
    Exceptions::fake();
    app()->bind(PriceResolver::class, fn (): PriceResolver => new class implements PriceResolver
    {
        public function resolve(Priceable&Model $priceable, PricingContext $context): ?ResolvedPrice
        {
            return $context->currency() === 'EUR' ? null : resolve(CatalogPriceResolver::class)->resolve($priceable, $context);
        }
    });

    $this->patch(route('shop.zone.update'), ['country_code' => 'FR'])
        ->assertInertiaFlash('toast', ['type' => 'error', 'message' => __(':count item(s) not available in :currency were removed from your cart.', ['count' => 2, 'currency' => 'EUR'])]);

    $this->cart->refresh();

    expect($this->cart->zone_id)->toBe($europe->id)
        ->and($this->cart->currency_code)->toBe('EUR')
        ->and($this->cart->lines()->count())->toBe(0);
});

it('moves the customer cart into the session zone on login', function (): void {
    $canada = Country::factory()->create(['cca2' => 'CA', 'name' => 'Canada']);
    $north = Zone::factory()->create(['is_enabled' => true, 'currency_id' => $this->zone->currency_id]);
    $north->countries()->attach($canada);
    GetCountriesByZone::flush();
    $this->cart->update(['customer_id' => $this->user->id]);

    Auth::logout();
    resolve(CartSessionManager::class)->forget();
    ZoneSessionManager::setSessionForCountryCode('CA');
    resolve(CartManager::class)->add(cartSession(), $this->product, 1);

    $this->post(route('login.store'), ['email' => $this->user->email, 'password' => 'password']);

    expect(cartSession()->id)->toBe($this->cart->id)
        ->and($this->cart->refresh()->zone_id)->toBe($north->id);
});

it('logs the customer in when the cart cannot follow the session zone', function (): void {
    Sleep::fake(syncWithCarbon: true);
    $canada = Country::factory()->create(['cca2' => 'CA', 'name' => 'Canada']);
    Zone::factory()->create(['is_enabled' => true, 'currency_id' => $this->zone->currency_id])->countries()->attach($canada);
    GetCountriesByZone::flush();

    Auth::logout();
    session()->put('zone_country_code', 'CA');
    Cache::lock("cart:payment-session:{$this->cart->public_id}", 180)->get();

    $this->post(route('login.store'), ['email' => $this->user->email, 'password' => 'password'])
        ->assertRedirect(route('dashboard', absolute: false));

    $this->assertAuthenticatedAs($this->user);
    expect($this->cart->refresh()->zone_id)->toBe($this->zone->id);
});

it('drops the address country the new zone does not cover', function (): void {
    $taxZone = TaxZone::factory()->create(['country_id' => $this->country->id]);
    TaxRate::factory()->create(['tax_zone_id' => $taxZone->id, 'rate' => 10]);
    $eur = Currency::query()->firstOrCreate(['code' => 'EUR'], ['name' => 'Euro', 'symbol' => '€', 'format' => '1.234,56 €']);
    $france = Country::factory()->create(['cca2' => 'FR', 'name' => 'France']);
    Zone::factory()->create(['is_enabled' => true, 'currency_id' => $eur->id])->countries()->attach($france);
    GetCountriesByZone::flush();
    $this->product->prices()->create(['amount' => 2300, 'currency_id' => $eur->id]);
    $cart = prepareCartForPayment($this->cart, $this->paymentMethod);

    expect(resolve(CartManager::class)->totals($cart)->taxTotal)->toBe(570);

    $this->patch(route('shop.zone.update'), ['country_code' => 'FR']);

    $cart = $cart->unsetRelations()->refresh();

    expect(resolve(CartManager::class)->totals($cart)->taxTotal)->toBe(0)
        ->and($cart->shippingAddress()->country_id)->toBeNull()
        ->and($cart->shippingAddress()->address_1)->toBe('1 Main Street')
        ->and($cart->billingAddress()->country_id)->toBeNull();
});

it('leaves the cart as it was when moving it to another zone fails', function (): void {
    $eur = Currency::query()->firstOrCreate(['code' => 'EUR'], ['name' => 'Euro', 'symbol' => '€', 'format' => '1.234,56 €']);
    $france = Country::factory()->create(['cca2' => 'FR', 'name' => 'France']);
    Zone::factory()->create(['is_enabled' => true, 'currency_id' => $eur->id])->countries()->attach($france);
    GetCountriesByZone::flush();
    $this->product->prices()->create(['amount' => 2300, 'currency_id' => $eur->id]);
    $other = Product::factory()->standard()->publish()->create();
    $other->prices()->create(['amount' => 1000, 'currency_id' => $this->zone->currency_id]);
    $other->mutateStock($this->inventory->id, 10);
    resolve(CartManager::class)->add($this->cart, $other->refresh(), 1);
    $cart = prepareCartForPayment($this->cart, $this->paymentMethod);
    CartModel::updating(fn (CartModel $updated) => $updated->isDirty('currency_code') ? throw new RuntimeException('Connection lost') : null);

    expect(fn () => ZoneSessionManager::moveCart($cart, resolve(GetCountriesByZone::class)->handle()->firstWhere('countryCode', 'FR')))
        ->toThrow(RuntimeException::class, 'Connection lost');

    $cart = $cart->unsetRelations()->refresh();

    expect($cart->zone_id)->toBe($this->zone->id)
        ->and($cart->currency_code)->toBe('USD')
        ->and($cart->payment_method_id)->toBe($this->paymentMethod->id)
        ->and($cart->lines()->count())->toBe(2)
        ->and($cart->shippingAddress()->country_id)->toBe($this->country->id);
});

it('keeps the zone and the cart together when the cart is being updated by another request', function (): void {
    Sleep::fake(syncWithCarbon: true);
    $eur = Currency::query()->firstOrCreate(['code' => 'EUR'], ['name' => 'Euro', 'symbol' => '€', 'format' => '1.234,56 €']);
    $france = Country::factory()->create(['cca2' => 'FR', 'name' => 'France']);
    $europe = Zone::factory()->create(['is_enabled' => true, 'currency_id' => $eur->id]);
    $europe->countries()->attach($france);
    GetCountriesByZone::flush();
    $this->product->prices()->create(['amount' => 2300, 'currency_id' => $eur->id]);
    $cart = prepareCartForPayment($this->cart, $this->paymentMethod);
    Cache::lock("cart:payment-session:{$cart->public_id}", 180)->get();

    $this->patch(route('shop.zone.update'), ['country_code' => 'FR'])
        ->assertRedirect()
        ->assertInertiaFlash('toast', ['type' => 'error', 'message' => __('Your cart is being updated, please try again in a moment.')]);

    $cart->refresh();

    expect($cart->zone_id)->toBe($this->zone->id)
        ->and($cart->currency_code)->toBe('USD')
        ->and($cart->payment_method_id)->toBe($this->paymentMethod->id)
        ->and(ZoneSessionManager::getSession()->currencyCode)->toBe('USD');
});

it('ships to the only country of the store before the customer picks one', function (): void {
    session()->forget('zone_country_code');

    expect(ZoneSessionManager::getSession()?->countryId)->toBe($this->country->id);

    $this->zone->countries()->attach(Country::factory()->create(['cca2' => 'CA', 'name' => 'Canada']));
    GetCountriesByZone::flush();

    expect(ZoneSessionManager::getSession())->toBeNull();
});

it('finds the countries of a zone enabled just after a visit to the storefront', function (): void {
    $this->zone->update(['is_enabled' => false]);
    GetCountriesByZone::flush();

    expect(resolve(GetCountriesByZone::class)->handle())->toBeEmpty();

    $this->zone->update(['is_enabled' => true]);
    $this->travel(11)->seconds();
    app()->forgetScopedInstances();

    expect(resolve(GetCountriesByZone::class)->handle())->toHaveCount(1);
});
