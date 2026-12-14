<?php

declare(strict_types=1);

use App\Actions\GetCountriesByZone;
use App\Actions\ZoneSessionManager;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Sleep;
use Inertia\Testing\AssertableInertia;
use Shopper\Cart\CartManager;
use Shopper\Cart\Exceptions\PaymentSessionCollectedException;
use Shopper\Core\Enum\DiscountRequirement;
use Shopper\Core\Events\Orders\OrderCreated;
use Shopper\Core\Exceptions\PaymentProviderUnavailableException;
use Shopper\Core\Models\Country;
use Shopper\Core\Models\Currency;
use Shopper\Core\Models\Discount;
use Shopper\Core\Models\Order;
use Shopper\Core\Models\PaymentMethod;
use Shopper\Core\Models\Zone;
use Shopper\Payment\Actions\IngestPaymentEvent;
use Shopper\Payment\Contracts\PaymentDriver;
use Shopper\Payment\DataTransferObjects\PaymentResult;
use Shopper\Payment\Models\PaymentTransaction;
use Shopper\Payment\Models\PaymentWebhookEvent;
use Shopper\Payment\PaymentManager;
use Shopper\Stripe\StripeDriver;

beforeEach(function (): void {
    $this->stripe = $stripe = Mockery::mock(PaymentDriver::class);
    $stripe->allows('isConfigured')->andReturnTrue();
    $stripe->allows('code')->andReturn('stripe');
    $stripe->allows('supportsRetrieval')->andReturnTrue();
    $stripe->allows('logo')->andReturnNull();

    // The manager binds creators to itself, so capture the mock instead of $this.
    resolve(PaymentManager::class)
        ->extend('stripe', fn (): PaymentDriver => $stripe)
        ->forgetDrivers();

    $this->card = PaymentMethod::factory()->create(['title' => 'Card', 'is_enabled' => true, 'driver' => 'stripe']);
    $this->card->zones()->attach($this->zone);

    $this->cart = prepareCartForPayment($this->cart, $this->card);

    resolve(CartManager::class)->setPaymentSession($this->cart, [
        'driver' => 'stripe',
        'reference' => 'pi_123',
        'amount' => 5700,
        'currency' => 'USD',
    ]);
});

function intent(string $status, int $amount = 5700): PaymentResult
{
    return new PaymentResult(success: true, status: $status, reference: 'pi_123', clientSecret: 'pi_123_secret', amount: $amount);
}

it('creates the order when Stripe sends the customer back', function (): void {
    $this->stripe->allows('retrievePayment')->with('pi_123')->andReturn(intent('authorized'));

    $response = $this->get(route('shop.checkout.stripe-return', ['payment_intent' => 'pi_123']));
    $order = Order::query()->sole();

    $response->assertRedirect(route('shop.checkout.success', ['order' => $order]));

    expect($order->price_amount)->toBe(5700)
        ->and(PaymentTransaction::query()->where('reference', 'pi_123')->value('order_id'))->toBe($order->id);

    // A refreshed return URL lands on the same order.
    $this->get(route('shop.checkout.stripe-return', ['payment_intent' => 'pi_123']))
        ->assertRedirect(route('shop.checkout.success', ['order' => $order]));

    expect(Order::query()->count())->toBe(1);
});

it('finds the cart without the session when the return opens elsewhere', function (): void {
    $this->stripe->allows('retrievePayment')->andReturn(intent('authorized'));
    session()->flush();

    $this->get(route('shop.checkout.stripe-return', ['payment_intent' => 'pi_123']))
        ->assertRedirectContains('/checkout/success/');

    expect(Order::query()->count())->toBe(1);
});

it('ignores an intent that is not pinned on one of the customer carts', function (): void {
    $this->get(route('shop.checkout.stripe-return', ['payment_intent' => 'pi_other']))
        ->assertRedirect(route('shop.checkout.index'))
        ->assertSessionHasErrors('payment');

    expect(Order::query()->count())->toBe(0);
});

it('does not create the order when the payment is not authorized', function (): void {
    $this->stripe->allows('retrievePayment')->andReturn(intent('requires_action'));

    $this->get(route('shop.checkout.stripe-return', ['payment_intent' => 'pi_123']))
        ->assertRedirect(route('shop.checkout.index'))
        ->assertSessionHasErrors('payment');

    expect(Order::query()->count())->toBe(0);
});

it('keeps the price the customer paid when the catalog price rose meanwhile', function (): void {
    $this->stripe->allows('retrievePayment')->andReturn(intent('authorized'));
    $this->product->prices()->update(['amount' => 3000]);

    $this->get(route('shop.checkout.stripe-return', ['payment_intent' => 'pi_123']))
        ->assertRedirectContains('/checkout/success/');

    expect(Order::query()->sole()->price_amount)->toBe(5700);
});

it('releases the payment when the order cannot be created', function (): void {
    $this->stripe->allows('retrievePayment')->andReturn(intent('authorized'));
    $this->stripe->expects('cancelPayment')->with('pi_123')->andReturn(intent('canceled'));
    PaymentMethod::query()->where('driver', 'stripe')->update(['is_enabled' => false]);

    $this->get(route('shop.checkout.stripe-return', ['payment_intent' => 'pi_123']))
        ->assertRedirect(route('shop.cart'))
        ->assertSessionHasErrors('order');

    expect(Order::query()->count())->toBe(0)
        ->and($this->cart->refresh()->payment_session)->toBeNull();
});

it('refunds a captured payment when the stock ran out', function (): void {
    $this->stripe->allows('retrievePayment')->andReturn(intent('captured'));
    $this->stripe->expects('refundPayment')
        ->withArgs(fn (string $reference, int $amount): bool => $reference === 'pi_123' && $amount === 5700)
        ->andReturn(intent('refunded'));
    $this->product->mutateStock($this->inventory->id, -99);

    $this->get(route('shop.checkout.stripe-return', ['payment_intent' => 'pi_123']))
        ->assertRedirect(route('shop.cart'))
        ->assertSessionHasErrors('order');

    expect(Order::query()->count())->toBe(0)
        ->and($this->cart->refresh()->payment_session)->toBeNull();
});

it('keeps the payment while another request is creating the order', function (): void {
    Sleep::fake(syncWithCarbon: true);
    $this->stripe->allows('retrievePayment')->andReturn(intent('captured'));
    $this->stripe->shouldNotReceive('refundPayment', 'cancelPayment');
    Cache::lock("cart:payment-session:{$this->cart->public_id}", 180)->get();

    $this->get(route('shop.checkout.stripe-return', ['payment_intent' => 'pi_123']))
        ->assertRedirect(route('shop.cart'))
        ->assertSessionHasErrors('order');

    expect($this->cart->refresh()->payment_session)->toMatchArray(['reference' => 'pi_123']);
});

it('sends the customer to the order when a listener fails after the order was created', function (): void {
    Exceptions::fake();
    Event::listen(OrderCreated::class, fn () => throw new RuntimeException('Listener failed'));
    $this->stripe->allows('retrievePayment')->andReturn(intent('captured'));
    $this->stripe->shouldNotReceive('refundPayment', 'cancelPayment');

    $response = $this->get(route('shop.checkout.stripe-return', ['payment_intent' => 'pi_123']));

    $response->assertRedirect(route('shop.checkout.success', ['order' => Order::query()->sole()]));

    Exceptions::assertReported(fn (RuntimeException $exception): bool => $exception->getMessage() === 'Listener failed');
});

it('keeps the payment pinned when the order fails for an unexpected reason', function (): void {
    Exceptions::fake();
    Order::creating(fn () => throw new RuntimeException('Database unavailable'));
    $this->stripe->allows('retrievePayment')->andReturn(intent('captured'));
    $this->stripe->shouldNotReceive('refundPayment', 'cancelPayment');

    $this->get(route('shop.checkout.stripe-return', ['payment_intent' => 'pi_123']))
        ->assertRedirect(route('shop.cart'))
        ->assertSessionHasErrors(['order' => __('Your order is being processed, please check your orders in a moment.')]);

    expect(Order::query()->count())->toBe(0)
        ->and($this->cart->refresh()->payment_session)->toMatchArray(['reference' => 'pi_123']);

    Exceptions::assertReported(fn (RuntimeException $exception): bool => $exception->getMessage() === 'Database unavailable');
});

it('sends an already paid intent straight to the order instead of the payment form', function (): void {
    $this->stripe->allows('retrievePayment')->andReturn(intent('authorized'));
    $this->option->update(['is_enabled' => false]);

    $this->post(route('shop.checkout.prepare-payment'), ['payment_method_id' => $this->card->id])
        ->assertRedirect(route('shop.checkout.stripe-return', ['payment_intent' => 'pi_123']));

    $this->get(route('shop.checkout.index', ['step' => 3]))
        ->assertRedirect(route('shop.checkout.stripe-return', ['payment_intent' => 'pi_123']));
});

it('resumes the pinned intent on the payment step', function (): void {
    $this->stripe->allows('retrievePayment')->with('pi_123')->andReturn(intent('pending'));

    $this->get(route('shop.checkout.index', ['step' => 3]))
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('step', 3)
            ->where('stripeData.client_secret', 'pi_123_secret'));
});

it('shows a price rise found on the payment step instead of reporting it', function (): void {
    Exceptions::fake();
    $this->stripe->allows('retrievePayment')->andReturn(intent('requires_payment_method'));
    $this->stripe->allows('cancelPayment')->andReturn(intent('canceled'));
    $this->product->prices()->update(['amount' => 3000]);

    $this->get(route('shop.checkout.index', ['step' => 3]))
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('stripeData', null)
            ->hasFlash('toast', ['type' => 'error', 'message' => __('shopper-cart::exceptions.price_changed')]));

    Exceptions::assertNothingReported();
});

it('opens a new intent for the current total when the cart changed', function (): void {
    $this->stripe->allows('retrievePayment')->andReturn(intent('requires_payment_method'));
    $this->stripe->expects('cancelPayment')->with('pi_123')->andReturn(intent('canceled'));
    resolve(CartManager::class)->add($this->cart, $this->product, 1);

    $this->stripe->expects('initiatePayment')->withArgs(fn (int $amount): bool => $amount === 8200)
        ->andReturn(new PaymentResult(success: true, status: 'pending', reference: 'pi_456', clientSecret: 'pi_456_secret'));

    $this->post(route('shop.checkout.prepare-payment'), ['payment_method_id' => $this->card->id])
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('shop.checkout.index', ['step' => 3]));

    expect($this->cart->refresh()->payment_session['reference'])->toBe('pi_456');
});

it('refuses to place a card order without the card form', function (): void {
    $this->post(route('shop.checkout.place-order'), ['payment_method_id' => $this->card->id])
        ->assertSessionHasErrors('payment');

    expect(Order::query()->count())->toBe(0);
});

it('keeps a paid card payment when the customer switches to another method', function (): void {
    Exceptions::fake();
    $this->stripe->allows('retrievePayment')->andReturn(intent('authorized'));
    $this->stripe->shouldNotReceive('cancelPayment');

    $this->post(route('shop.checkout.place-order'), ['payment_method_id' => $this->paymentMethod->id])
        ->assertRedirect()
        ->assertInertiaFlash('toast', ['type' => 'error', 'message' => (new PaymentSessionCollectedException)->getMessage()]);

    expect(Order::query()->count())->toBe(0)
        ->and($this->cart->refresh()->payment_method_id)->toBe($this->card->id)
        ->and($this->cart->payment_session)->toMatchArray(['reference' => 'pi_123']);

    Exceptions::assertNotReported(PaymentSessionCollectedException::class);
});

it('leaves the pinned payment alone when a coupon does not apply', function (): void {
    $this->stripe->allows('retrievePayment')->andReturn(intent('requires_payment_method'));
    $this->stripe->shouldNotReceive('cancelPayment');
    Discount::factory()->create([
        'code' => 'BIGSPENDER',
        'is_active' => true,
        'type' => 'percentage',
        'value' => 10,
        'apply_to' => 'order',
        'min_required' => DiscountRequirement::Price->value,
        'min_required_value' => 100000,
        'eligibility' => 'everyone',
    ]);

    $this->post(route('shop.cart.coupon.apply'), ['coupon_code' => 'BIGSPENDER'])
        ->assertSessionHasErrors(['coupon_code' => __('This code is not valid for your cart.')]);

    expect($this->cart->refresh()->payment_session)->toMatchArray(['reference' => 'pi_123'])
        ->and($this->cart->promotions()->count())->toBe(0);
});

it('opens no payment for an address outside the cart zone', function (): void {
    $this->stripe->shouldNotReceive('initiatePayment');
    $this->stripe->allows('retrievePayment')->andReturn(intent('requires_payment_method'));
    $this->cart->shippingAddress()->update(['country_id' => Country::factory()->create(['cca2' => 'FR', 'name' => 'France'])->id]);

    $this->post(route('shop.checkout.prepare-payment'), ['payment_method_id' => $this->card->id])
        ->assertRedirect(route('shop.checkout.index', ['step' => 1]))
        ->assertSessionHasErrors('country_id');
});

it('keeps a paid payment when the address country left the zone meanwhile', function (): void {
    $this->stripe->allows('retrievePayment')->with('pi_123')->andReturn(intent('authorized'));
    $this->stripe->shouldNotReceive('refundPayment', 'cancelPayment');
    $this->zone->countries()->detach($this->country);

    $this->get(route('shop.checkout.stripe-return', ['payment_intent' => 'pi_123']))
        ->assertRedirect(route('shop.checkout.success', ['order' => Order::query()->sole()]));
});

it('takes a paid cart whose country left the zone back to the order', function (): void {
    $this->stripe->allows('retrievePayment')->with('pi_123')->andReturn(intent('captured'));
    $this->stripe->shouldNotReceive('refundPayment', 'cancelPayment');
    $this->zone->countries()->detach($this->country);

    $this->get(route('shop.checkout.index', ['step' => 3]))
        ->assertRedirect(route('shop.checkout.stripe-return', ['payment_intent' => 'pi_123']));

    $this->post(route('shop.checkout.shipping-option'), ['shipping_option_id' => "main-carrier:{$this->option->public_id}"])
        ->assertRedirect(route('shop.checkout.stripe-return', ['payment_intent' => 'pi_123']));

    $this->get(route('shop.checkout.stripe-return', ['payment_intent' => 'pi_123']))
        ->assertRedirect(route('shop.checkout.success', ['order' => Order::query()->sole()]));
});

it('keeps a paid payment when the customer picks another country of the same zone', function (): void {
    $this->stripe->allows('retrievePayment')->andReturn(intent('captured'));
    $this->stripe->shouldNotReceive('refundPayment', 'cancelPayment');
    $canada = Country::factory()->create(['cca2' => 'CA', 'name' => 'Canada']);
    $this->zone->countries()->attach($canada);
    GetCountriesByZone::flush();

    $this->patch(route('shop.zone.update'), ['country_code' => 'CA'])
        ->assertInertiaFlashMissing('toast');

    expect($this->cart->refresh()->payment_session['reference'])->toBe('pi_123')
        ->and(ZoneSessionManager::getSession()->countryId)->toBe($canada->id);
});

it('opens the address step when the provider cannot tell whether an out of zone cart was paid', function (): void {
    Exceptions::fake();
    $this->stripe->allows('retrievePayment')->andThrow(new RuntimeException('Stripe is down'));
    $this->zone->countries()->detach($this->country);

    $this->get(route('shop.checkout.index'))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->where('step', 1)
            ->hasFlash('toast', ['type' => 'error', 'message' => __('The payment provider is unavailable, please try again in a moment.')]));

    Exceptions::assertReported(PaymentProviderUnavailableException::class);
});

it('cancels the pending payment before the zone move writes to the cart', function (): void {
    $levels = [];
    $this->stripe->allows('retrievePayment')->andReturn(intent('requires_payment_method'));
    $this->stripe->expects('cancelPayment')->andReturnUsing(function () use (&$levels): PaymentResult {
        $levels[] = DB::transactionLevel();

        return intent('canceled');
    });
    $eur = Currency::query()->firstOrCreate(['code' => 'EUR'], ['name' => 'Euro', 'symbol' => '€', 'format' => '1.234,56 €']);
    $france = Country::factory()->create(['cca2' => 'FR', 'name' => 'France']);
    Zone::factory()->create(['is_enabled' => true, 'currency_id' => $eur->id])->countries()->attach($france);
    GetCountriesByZone::flush();
    $this->product->prices()->create(['amount' => 2300, 'currency_id' => $eur->id]);
    $outside = DB::transactionLevel();

    $this->patch(route('shop.zone.update'), ['country_code' => 'FR']);

    expect($levels)->toBe([$outside])
        ->and($this->cart->refresh()->payment_session)->toBeNull()
        ->and($this->cart->currency_code)->toBe('EUR');
});

it('cancels the pending payment before clearing an address country that left the zone', function (): void {
    $levels = [];
    $this->stripe->allows('retrievePayment')->andReturn(intent('requires_payment_method'));
    $this->stripe->expects('cancelPayment')->andReturnUsing(function () use (&$levels): PaymentResult {
        $levels[] = DB::transactionLevel();

        return intent('canceled');
    });
    $canada = Country::factory()->create(['cca2' => 'CA', 'name' => 'Canada']);
    $this->zone->countries()->detach($this->country);
    $this->zone->countries()->attach($canada);
    GetCountriesByZone::flush();
    $outside = DB::transactionLevel();

    $this->patch(route('shop.zone.update'), ['country_code' => 'CA']);

    expect($levels)->toBe([$outside])
        ->and($this->cart->refresh()->payment_session)->toBeNull()
        ->and($this->cart->shippingAddress()->country_id)->toBeNull();
});

it('rejects a Stripe webhook with an invalid signature', function (): void {
    resolve(PaymentManager::class)
        ->extend('stripe', fn (): PaymentDriver => new StripeDriver('sk_test_fake', 'pk_test_fake', 'whsec_fake'))
        ->forgetDrivers();

    $this->postJson('/webhooks/stripe', ['id' => 'evt_1'], ['Stripe-Signature' => 't=1,v1=forged'])
        ->assertStatus(400);

    expect(PaymentWebhookEvent::query()->count())->toBe(0);
});

it('keeps the cart in its zone when a paid card payment is pinned on it', function (): void {
    $this->stripe->allows('retrievePayment')->andReturn(intent('authorized'));
    $this->stripe->shouldNotReceive('cancelPayment');
    $eur = Currency::query()->firstOrCreate(['code' => 'EUR'], ['name' => 'Euro', 'symbol' => '€', 'format' => '1.234,56 €']);
    $france = Country::factory()->create(['cca2' => 'FR', 'name' => 'France']);
    Zone::factory()->create(['is_enabled' => true, 'currency_id' => $eur->id])->countries()->attach($france);
    GetCountriesByZone::flush();
    $this->product->prices()->create(['amount' => 2300, 'currency_id' => $eur->id]);

    $this->patch(route('shop.zone.update'), ['country_code' => 'FR'])
        ->assertRedirect()
        ->assertInertiaFlash('toast', ['type' => 'error', 'message' => (new PaymentSessionCollectedException)->getMessage()]);

    $cart = $this->cart->refresh();
    $line = $cart->lines()->sole();

    expect($cart->zone_id)->toBe($this->zone->id)
        ->and($cart->currency_code)->toBe('USD')
        ->and($cart->payment_method_id)->toBe($this->card->id)
        ->and($cart->payment_session)->toMatchArray(['reference' => 'pi_123'])
        ->and($line->quantity)->toBe(2)
        ->and($line->unit_price_amount)->toBe(2500)
        ->and(ZoneSessionManager::getSession()->countryCode)->toBe('US');
});

it('asks to retry when the payment provider does not answer on a method switch', function (): void {
    Exceptions::fake();
    $this->stripe->allows('retrievePayment')->andThrow(new RuntimeException('Stripe is down'));

    $this->post(route('shop.checkout.place-order'), ['payment_method_id' => $this->paymentMethod->id])
        ->assertRedirect()
        ->assertInertiaFlash('toast', ['type' => 'error', 'message' => __('The payment provider is unavailable, please try again in a moment.')]);

    expect(Order::query()->count())->toBe(0);

    Exceptions::assertReported(PaymentProviderUnavailableException::class);
});

it('fails a webhook hitting a locked cart so the provider retries it', function (): void {
    Exceptions::fake();
    app()->bind(IngestPaymentEvent::class, fn () => throw new LockTimeoutException);

    $this->postJson('/webhooks/stripe', ['id' => 'evt_1'])->assertInternalServerError();

    Exceptions::assertReported(LockTimeoutException::class);
});

it('rejects webhooks for unknown payment drivers', function (): void {
    $this->postJson('/webhooks/ghost')->assertNotFound();
});
