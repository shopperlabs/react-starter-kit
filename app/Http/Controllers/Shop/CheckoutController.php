<?php

declare(strict_types=1);

namespace App\Http\Controllers\Shop;

use App\Actions\Checkout\CompleteCheckout;
use App\Actions\Checkout\CreatePaymentSession;
use App\Actions\Checkout\FetchDeliveryRates;
use App\Actions\Checkout\FetchPaymentMethods;
use App\Actions\ZoneSessionManager;
use App\Exceptions\CheckoutException;
use App\Exceptions\ShippingAddressOutsideZoneException;
use App\Http\Controllers\Controller;
use App\Http\Controllers\StripeReturnController;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Shopper\Cart\CartManager;
use Shopper\Cart\CartSessionManager;
use Shopper\Cart\Exceptions\CartCompletedException;
use Shopper\Cart\Models\Cart;
use Shopper\Core\Contracts\PaymentSessionGateway;
use Shopper\Core\Enum\AddressType;
use Shopper\Core\Exceptions\PaymentProviderUnavailableException;
use Shopper\Payment\DataTransferObjects\PaymentResult;
use Shopper\Payment\Services\PaymentProcessingService;
use Throwable;

/**
 * Addresses, delivery option, payment method and payment session all live on
 * the cart, so the checkout survives a refresh and the order is built from it.
 */
final class CheckoutController extends Controller
{
    public function index(Request $request): RedirectResponse|Response
    {
        $cart = $this->cart();

        if (! $cart) {
            return redirect()->route('shop.cart');
        }

        $cart->load(['lines.purchasable.media', 'zone.countries', 'paymentMethod']);

        $deliveryRates = resolve(FetchDeliveryRates::class);
        $shipsToZone = $deliveryRates->shipsToZone($cart);

        if (! $shipsToZone && $this->paymentCollected($cart)) {
            return redirect()->route('shop.checkout.stripe-return', ['payment_intent' => $cart->payment_session['reference']]);
        }

        $delivery = $shipsToZone
            ? $deliveryRates->handle($cart)
            : ['options' => [], 'warnings' => []];

        $maxStep = match (true) {
            ! $shipsToZone => 1,
            $cart->shipping_option_id !== null => 3,
            default => 2,
        };

        $step = min(max($request->integer('step', $maxStep), 1), $maxStep);
        $payment = $step === 3 ? $this->stripePayment($cart) : null;

        if ($payment && in_array($payment->status, StripeReturnController::PAID_STATUSES, true)) {
            return redirect()->route('shop.checkout.stripe-return', ['payment_intent' => $payment->reference]);
        }

        return Inertia::render('shop/checkout', [
            'cart' => $cart->makeHidden('payment_session'),
            'cartContext' => cart_context($cart),
            'savedAddresses' => Auth::user()->addresses()
                ->whereIn('country_id', $cart->zone?->countries->modelKeys() ?? [])
                ->with('country')
                ->get(),
            'shippingAddress' => $this->shippingAddress($cart, $shipsToZone),
            'deliveryOptions' => $delivery['options'],
            'deliveryWarnings' => $delivery['warnings'],
            'selectedDeliveryOption' => $cart->shipping_option_id,
            'paymentOptions' => $cart->zone ? resolve(FetchPaymentMethods::class)->handle($cart->zone) : [],
            'selectedPaymentMethod' => $cart->payment_method_id ? (int) $cart->payment_method_id : null,
            'step' => $step,
            'stripeData' => $payment?->clientSecret ? [
                'client_secret' => $payment->clientSecret,
                'publishable_key' => (string) config('shopper.stripe.publishable_key'),
                'return_url' => route('shop.checkout.stripe-return'),
            ] : null,
        ]);
    }

    public function saveShippingAddress(Request $request): RedirectResponse
    {
        $cart = $this->cart();

        if (! $cart) {
            return redirect()->route('shop.cart');
        }

        $request->merge(['country_id' => $request->input('country_id') ?? ZoneSessionManager::getSession()?->countryId]);

        $data = $request->validate([
            'first_name' => ['required', 'string', 'max:255'],
            'last_name' => ['required', 'string', 'max:255'],
            'street_address' => ['required', 'string', 'max:255'],
            'street_address_plus' => ['nullable', 'string', 'max:255'],
            'postal_code' => ['required', 'string', 'max:20'],
            'city' => ['required', 'string', 'max:255'],
            'state' => ['nullable', 'string', 'max:255'],
            'phone_number' => ['nullable', 'string', 'max:20'],
            'country_id' => ['required', 'integer', Rule::in($cart->zone?->countries->modelKeys() ?? [])],
        ]);

        $address = [
            'first_name' => $data['first_name'],
            'last_name' => $data['last_name'],
            'address_1' => $data['street_address'],
            'address_2' => $data['street_address_plus'] ?? null,
            'postal_code' => $data['postal_code'],
            'city' => $data['city'],
            'state' => $data['state'] ?? null,
            'phone' => $data['phone_number'] ?? null,
            'country_id' => $data['country_id'],
        ];

        $manager = resolve(CartManager::class);
        $manager->addAddress($cart, AddressType::Shipping, $address);
        $manager->addAddress($cart, AddressType::Billing, $address);

        return redirect()->route('shop.checkout.index', ['step' => 2]);
    }

    public function saveShippingOption(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'shipping_option_id' => ['required', 'string'],
        ]);

        $cart = $this->cart();

        if (! $cart) {
            return redirect()->route('shop.cart');
        }

        $deliveryRates = resolve(FetchDeliveryRates::class);

        if (! $deliveryRates->shipsToZone($cart)) {
            return $this->paymentCollected($cart)
                ? redirect()->route('shop.checkout.stripe-return', ['payment_intent' => $cart->payment_session['reference']])
                : $this->backToAddress();
        }

        $option = collect($deliveryRates->handle($cart)['options'])
            ->firstWhere('id', $data['shipping_option_id']);

        if (! $option) {
            return back()->withErrors(['shipping_option_id' => __('Selected option is no longer available.')]);
        }

        resolve(CartManager::class)->setShippingMethod($cart, $option['id'], (int) $option['amount'], $option['name']);

        return redirect()->route('shop.checkout.index', ['step' => 3]);
    }

    /**
     * Stripe: pin the method on the cart and open (or resume) the intent for
     * the current total. The order is created on the Stripe return.
     */
    public function preparePayment(Request $request): RedirectResponse
    {
        $cart = $this->cart();

        if (! $cart) {
            return redirect()->route('shop.cart');
        }

        if ($error = $this->selectPaymentMethod($request, $cart)) {
            return $error;
        }

        if ($cart->paymentMethod?->driver === 'stripe') {
            try {
                $payment = resolve(CreatePaymentSession::class)->handle($cart);
            } catch (CartCompletedException) {
                return redirect()->route('shop.checkout.success', ['order' => $cart->refresh()->order_id]);
            } catch (ShippingAddressOutsideZoneException) {
                return $this->backToAddress();
            } catch (CheckoutException $exception) {
                return back()->withErrors(['payment' => $exception->getMessage()]);
            }

            if (in_array($payment->status, StripeReturnController::PAID_STATUSES, true)) {
                return redirect()->route('shop.checkout.stripe-return', ['payment_intent' => $payment->reference]);
            }
        }

        return redirect()->route('shop.checkout.index', ['step' => 3]);
    }

    /**
     * Manual methods (cash on delivery, bank transfer): the order is created now.
     */
    public function placeOrder(Request $request): RedirectResponse
    {
        $cart = $this->cart();

        if (! $cart) {
            return redirect()->route('shop.cart');
        }

        if ($error = $this->selectPaymentMethod($request, $cart)) {
            return $error;
        }

        if ($cart->paymentMethod?->driver === 'stripe') {
            return back()->withErrors(['payment' => __('Use the card form to complete this order.')]);
        }

        try {
            $order = resolve(CompleteCheckout::class)->handle($cart);

            if ($order->wasRecentlyCreated) {
                resolve(PaymentProcessingService::class)->initiate($order);
            }

            resolve(CartSessionManager::class)->forget();

            return redirect()->route('shop.checkout.success', ['order' => $order->id]);
        } catch (ShippingAddressOutsideZoneException) {
            return $this->backToAddress();
        } catch (CheckoutException $exception) {
            return back()->withErrors(['order' => $exception->getMessage()]);
        } catch (LockTimeoutException) {
            return back()->withErrors(['order' => __('Your order is being processed, please check your orders in a moment.')]);
        } catch (Throwable $exception) {
            report($exception);

            return back()->withErrors(['order' => __('An error occurred while placing your order. Please try again.')]);
        }
    }

    private function cart(): ?Cart
    {
        $cart = resolve(CartSessionManager::class)->current();

        return $cart && $cart->lines->isNotEmpty() ? $cart : null;
    }

    private function paymentCollected(Cart $cart): bool
    {
        try {
            return $cart->holdsProviderPaymentSession()
                && resolve(PaymentSessionGateway::class)->collected($cart->payment_session) === true;
        } catch (PaymentProviderUnavailableException $exception) {
            report($exception);
            Inertia::flash('toast', ['type' => 'error', 'message' => __('The payment provider is unavailable, please try again in a moment.')]);

            return false;
        }
    }

    private function backToAddress(): RedirectResponse
    {
        return redirect()->route('shop.checkout.index', ['step' => 1])
            ->withErrors(['country_id' => (new ShippingAddressOutsideZoneException)->getMessage()]);
    }

    private function selectPaymentMethod(Request $request, Cart $cart): ?RedirectResponse
    {
        $data = $request->validate([
            'payment_method_id' => ['required', 'integer'],
        ]);

        $available = $cart->zone
            && collect(resolve(FetchPaymentMethods::class)->handle($cart->zone))->contains('id', $data['payment_method_id']);

        if (! $available) {
            return back()->withErrors(['payment_method_id' => __('Selected payment method is no longer available.')]);
        }

        $manager = resolve(CartManager::class);
        $manager->setPaymentMethod($cart, (int) $data['payment_method_id']);
        $manager->setEmail($cart, Auth::user()->email);

        $cart->load('paymentMethod');

        return null;
    }

    /**
     * The shipping address saved on the cart, mapped to the form fields.
     *
     * @return array<string, int|string|null>|null
     */
    private function shippingAddress(Cart $cart, bool $shipsToZone): ?array
    {
        $address = $cart->shippingAddress();

        if (! $address) {
            return null;
        }

        return [
            'first_name' => $address->first_name ?? '',
            'last_name' => $address->last_name ?? '',
            'street_address' => $address->address_1 ?? '',
            'street_address_plus' => $address->address_2 ?? '',
            'postal_code' => $address->postal_code ?? '',
            'city' => $address->city ?? '',
            'state' => $address->state ?? '',
            'phone_number' => $address->phone ?? '',
            'country_id' => $shipsToZone ? $address->country_id : null,
        ];
    }

    /**
     * Resume the intent pinned on the cart, or open a new one when the total
     * changed since, so the card form always charges the current total.
     */
    private function stripePayment(Cart $cart): ?PaymentResult
    {
        if ($cart->paymentMethod?->driver !== 'stripe' || $cart->payment_session === null) {
            return null;
        }

        try {
            return resolve(CreatePaymentSession::class)->handle($cart);
        } catch (CheckoutException $exception) {
            Inertia::flash('toast', ['type' => 'error', 'message' => $exception->getMessage()]);

            return null;
        } catch (Throwable $exception) {
            report($exception);

            return null;
        }
    }
}
