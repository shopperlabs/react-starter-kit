<?php

declare(strict_types=1);

use App\Actions\ZoneSessionManager;
use App\DTO\CountryByZoneData;
use App\Models\Channel;
use Shopper\Cart\CartManager;
use Shopper\Cart\CartSessionManager;
use Shopper\Cart\Models\Cart;
use Shopper\Core\Models\TaxZone;

if (! function_exists('cartSession')) {
    function cartSession(): Cart
    {
        $session = resolve(CartSessionManager::class);
        $cart = $session->current();

        if (! $cart instanceof Cart) {
            $zone = ZoneSessionManager::getSession();
            /** @var ?Channel $defaultChannel */
            $defaultChannel = Channel::query()->scopes('default')->first();

            $cart = $session->create([
                'currency_code' => current_currency(),
                'channel_id' => $defaultChannel?->id,
                'zone_id' => $zone?->zoneId,
                'customer_id' => auth()->id(),
            ]);
        }

        return $cart;
    }
}

if (! function_exists('current_currency')) {
    function current_currency(): string
    {
        return ZoneSessionManager::getSession()?->currencyCode ?? shopper_currency();
    }
}

if (! function_exists('current_tax_label')) {
    function current_tax_label(): string
    {
        return once(function (): string {
            $zone = ZoneSessionManager::getSession();

            if (! $zone instanceof CountryByZoneData) {
                return '';
            }

            $taxZone = TaxZone::query()
                ->whereHas('country', fn ($q) => $q->where('cca2', $zone->countryCode))
                ->whereNull('province_code')
                ->first();

            return $taxZone?->is_tax_inclusive ? __('TTC') : __('HT');
        });
    }
}

if (! function_exists('cart_context')) {
    /**
     * The cart totals as the storefront reads them.
     *
     * @return array<string, mixed>
     */
    function cart_context(Cart $cart): array
    {
        $context = resolve(CartManager::class)->totals($cart);

        return [
            'subtotal' => $context->subtotal,
            'discountTotal' => $context->discountTotal,
            'taxTotal' => $context->taxTotal,
            'shippingTotal' => $context->shippingTotal,
            'total' => $context->total,
            'taxInclusive' => $context->taxInclusive,
            'lineSubtotals' => $context->lineSubtotals,
        ];
    }
}
