import { Link } from '@inertiajs/react';
import PriceDisplay from '@/components/shop/price-display';
import * as shop from '@/routes/shop';
import type { Product } from '@/types/shop';

export default function ProductCard({ product }: { product: Product }) {
  const thumbnail = product.thumbnail ?? product.images?.[0]?.url ?? null;
  const price = product.prices?.[0] ?? null;
  const amount = price?.amount ?? null;
  const percentage =
    amount !== null && price?.compare_amount && price.compare_amount > amount
      ? Math.round(
          ((price.compare_amount - amount) / price.compare_amount) * 100,
        )
      : null;

  return (
    <div className="group relative">
      <div className="relative aspect-square overflow-hidden rounded-lg bg-zinc-100 dark:bg-zinc-800">
        {thumbnail && (
          <img
            src={thumbnail}
            alt={product.name}
            loading="lazy"
            className="size-full object-cover object-center transition duration-300 group-hover:scale-105"
          />
        )}
        {!!percentage && (
          <span className="absolute top-3 left-3 inline-flex items-center rounded-full bg-red-500 px-2.5 py-0.5 text-xs font-medium text-white">
            -{percentage}%
          </span>
        )}
      </div>

      <h3 className="mt-3 text-sm text-zinc-700 transition group-hover:text-zinc-900 dark:text-zinc-300 dark:group-hover:text-white">
        <Link href={shop.product.url({ product: product.slug })}>
          <span className="absolute inset-0" />
          {product.name}
        </Link>
      </h3>

      {product.brand && (
        <p className="mt-0.5 text-xs text-zinc-500">{product.brand.name}</p>
      )}

      <div className="mt-1">
        <PriceDisplay price={price} size="sm" />
      </div>
    </div>
  );
}
