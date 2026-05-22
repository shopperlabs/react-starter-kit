import { Lock } from 'lucide-react';
import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { useShop } from '@/hooks/use-shop';
import { useStripeElements } from '@/hooks/use-stripe-elements';
import { formatMoney } from '@/lib/format';

type Props = {
  clientSecret: string;
  publishableKey: string;
  returnUrl: string;
  total?: number;
};

export default function StripePaymentForm({
  clientSecret,
  publishableKey,
  returnUrl,
  total,
}: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const { currency, taxLabel } = useShop();

  const { submitting, error, confirm } = useStripeElements(
    { clientSecret, publishableKey },
    mountRef,
  );

  async function pay(): Promise<void> {
    await confirm(returnUrl);
  }

  return (
    <div className="space-y-4">
      <div ref={mountRef} className="min-h-[240px]" />

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex flex-col gap-3 border-t border-zinc-200 pt-5 dark:border-zinc-700">
        <div className="flex items-center justify-between gap-4">
          {total !== undefined && (
            <div className="flex flex-col">
              <span className="text-xs text-zinc-500">Total {taxLabel}</span>
              <span className="text-lg font-semibold text-zinc-900 dark:text-white">
                {formatMoney(total, currency)}
              </span>
            </div>
          )}
          <Button type="button" disabled={submitting} onClick={pay}>
            {submitting ? 'Processing...' : 'Pay now'}
          </Button>
        </div>
        <p className="inline-flex items-center gap-1.5 text-xs text-zinc-500">
          <Lock className="size-3" aria-hidden="true" />
          Secure &amp; encrypted
        </p>
      </div>
    </div>
  );
}
