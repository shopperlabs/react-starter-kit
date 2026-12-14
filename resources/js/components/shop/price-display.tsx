import { useShop } from '@/hooks/use-shop';
import { formatMoney } from '@/lib/format';
import type { Price } from '@/types/shop';

type Size = 'sm' | 'md' | 'lg';

const sizeMap: Record<Size, string> = {
  lg: 'text-2xl',
  md: 'text-lg',
  sm: 'text-sm',
};

export default function PriceDisplay({
  price,
  size = 'sm',
}: {
  price: Price | null;
  size?: Size;
}) {
  const { currency, taxLabel } = useShop();
  const amount = price?.amount ?? null;

  const percentage =
    amount !== null && price?.compare_amount && price.compare_amount > amount
      ? Math.round(
          ((price.compare_amount - amount) / price.compare_amount) * 100,
        )
      : null;

  return (
    <div className={sizeMap[size]}>
      {amount !== null ? (
        <>
          <p className="flex items-center gap-2">
            <span className="font-semibold text-zinc-900 dark:text-white">
              {formatMoney(amount, currency)}
            </span>
            {taxLabel && (
              <span className="text-xs text-zinc-500">{taxLabel}</span>
            )}
          </p>

          {!!percentage && (
            <p className="mt-0.5 flex items-center gap-1.5 sm:mt-0 sm:inline-flex">
              <span className="sr-only">Original:</span>
              <span className="text-zinc-400 line-through">
                {formatMoney(price?.compare_amount ?? 0, currency)}
              </span>
              <span className="inline-flex items-center rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700">
                -{percentage}%
              </span>
            </p>
          )}
        </>
      ) : (
        <p className="font-semibold text-zinc-900 dark:text-white">
          Price unavailable
        </p>
      )}
    </div>
  );
}
