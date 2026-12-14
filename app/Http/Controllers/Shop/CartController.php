<?php

declare(strict_types=1);

namespace App\Http\Controllers\Shop;

use App\Actions\Cart\AddToCart;
use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\ProductVariant;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Inertia\Inertia;
use Inertia\Response;
use Shopper\Cart\CartManager;
use Shopper\Cart\CartSessionManager;
use Shopper\Cart\Discounts\DiscountValidator;
use Shopper\Cart\Discounts\PromotionResolver;
use Shopper\Cart\Exceptions\InsufficientStockException;
use Shopper\Cart\Models\Cart;
use Shopper\Core\Enum\PromotionSource;
use Shopper\Core\Models\Discount;

/**
 * No checkout state to reset here: the checkout re-quotes the delivery option
 * and the payment session against the cart total when the order is placed.
 */
final class CartController extends Controller
{
    public function index(): Response
    {
        $cart = resolve(CartSessionManager::class)->current();

        $cart?->load([
            'lines.purchasable' => fn (MorphTo $morphTo) => $morphTo->morphWith([
                ProductVariant::class => ['media', 'product'],
                Product::class => ['media'],
            ]),
            'promotions',
        ]);

        return Inertia::render('shop/cart', [
            'cart' => $cart?->makeHidden('payment_session'),
            'cartContext' => $cart ? cart_context($cart) : null,
        ]);
    }

    public function add(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'product_id' => ['required', 'integer', 'exists:'.shopper_table('products').',id'],
            'variant_id' => ['nullable', 'integer', 'exists:'.shopper_table('product_variants').',id'],
            'quantity' => ['nullable', 'integer', 'min:1', 'max:10'],
        ]);

        $product = Product::query()->scopes('publish')->findOrFail($data['product_id']);
        $variant = isset($data['variant_id'])
            ? ProductVariant::query()->where('product_id', $product->id)->findOrFail($data['variant_id'])
            : null;

        try {
            resolve(AddToCart::class)->handle($product, $variant, $data['quantity'] ?? 1);
        } catch (InsufficientStockException) {
            return back()->withErrors(['cart' => __('Insufficient stock available.')]);
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Product added to cart!')]);

        return back();
    }

    public function update(Request $request, int $line): RedirectResponse
    {
        $data = $request->validate([
            'quantity' => ['required', 'integer', 'min:1', 'max:10'],
        ]);

        $cart = resolve(CartSessionManager::class)->current();

        if (! $cart) {
            return back();
        }

        try {
            resolve(CartManager::class)->update($cart, $line, ['quantity' => $data['quantity']]);
        } catch (InsufficientStockException) {
            return back()->withErrors(['cart' => __('Not enough stock for this quantity.')]);
        }

        return back();
    }

    /**
     * A code is only kept when it really applies to the cart: the promotion
     * engine decides, and a code that would not discount anything is rolled back.
     * One message for unknown and non-applicable codes, so codes cannot be
     * enumerated.
     */
    public function applyCoupon(Request $request): RedirectResponse
    {
        $key = 'coupon:'.($request->user()?->id ?? $request->session()->getId());

        if (RateLimiter::tooManyAttempts($key, 5)) {
            return back()->withErrors(['coupon_code' => __('Too many attempts. Please try again in a minute.')]);
        }

        RateLimiter::hit($key);

        $data = $request->validate(['coupon_code' => ['required', 'string', 'max:50']]);

        $cart = resolve(CartSessionManager::class)->current();
        $code = mb_trim($data['coupon_code']);
        $discount = Discount::query()->where('code', $code)->first();
        $invalid = __('This code is not valid for your cart.');

        if (! $cart || ! $discount instanceof Discount || ! $discount->is_active) {
            return back()->withErrors(['coupon_code' => $invalid]);
        }

        $manager = resolve(CartManager::class);

        $applied = $manager->withPaymentSessionLock($cart, function () use ($cart, $code, $discount, $manager): bool {
            if (! $this->couponApplies($cart->unsetRelations()->refresh(), $code, $discount)) {
                return false;
            }

            $manager->applyCoupon($cart, $code);

            return true;
        });

        if (! $applied) {
            return back()->withErrors(['coupon_code' => $invalid]);
        }

        return back();
    }

    public function removeCoupon(string $code): RedirectResponse
    {
        $cart = resolve(CartSessionManager::class)->current();

        if ($cart) {
            resolve(CartManager::class)->removeCoupon($cart, $code);
        }

        return back();
    }

    public function destroy(int $line): RedirectResponse
    {
        $cart = resolve(CartSessionManager::class)->current();

        if ($cart) {
            resolve(CartManager::class)->remove($cart, $line);
        }

        return back();
    }

    public function clear(): RedirectResponse
    {
        $cart = resolve(CartSessionManager::class)->current();

        if ($cart) {
            resolve(CartManager::class)->clear($cart);
        }

        return back();
    }

    private function couponApplies(Cart $cart, string $code, Discount $discount): bool
    {
        DB::beginTransaction();

        try {
            $cart->promotions()->firstOrCreate(
                ['discount_id' => $discount->id],
                ['source' => PromotionSource::Code->value, 'code' => $code],
            );

            $context = resolve(CartManager::class)->calculate($cart);

            return resolve(DiscountValidator::class)->validate($discount, $context)->valid
                && resolve(PromotionResolver::class)->wouldApply($discount, $context);
        } finally {
            DB::rollBack();
            $cart->unsetRelations();
        }
    }
}
