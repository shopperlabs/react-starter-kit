import { router, usePage } from '@inertiajs/react';
import * as zone from '@/routes/shop/zone';
import type { ShopSharedProps } from '@/types/shop';

/**
 * Accessor for the shared shop props injected by HandleInertiaRequests.
 */
export function useShop() {
  const page = usePage<{ shop: ShopSharedProps }>();
  const shop = page.props.shop;

  function changeZone(countryCode: string): void {
    router.patch(
      zone.update.url(),
      { country_code: countryCode },
      { preserveScroll: true, preserveState: true },
    );
  }

  return {
    shop,
    cartCount: shop.cart_count,
    currency: shop.currency,
    zone: shop.zone,
    channels: shop.channels,
    availableZones: shop.available_zones,
    taxLabel: shop.tax_label,
    changeZone,
  };
}
