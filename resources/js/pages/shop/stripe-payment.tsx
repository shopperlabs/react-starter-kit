import { Head } from '@inertiajs/react';
import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { useStripeElements } from '@/hooks/use-stripe-elements';
import type { Order } from '@/types/shop';

type Props = {
  order: Order;
  clientSecret: string;
  publishableKey: string;
  returnUrl: string;
};

function StripePayment({
  order,
  clientSecret,
  publishableKey,
  returnUrl,
}: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const { ready, submitting, error, confirm } = useStripeElements(
    { publishableKey, clientSecret },
    mountRef,
  );

  async function pay(e: React.FormEvent): Promise<void> {
    e.preventDefault();
    await confirm(returnUrl);
  }

  return (
    <>
      <Head title="Complete your payment" />

      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
        <h1 className="font-heading text-2xl font-semibold text-zinc-900 dark:text-white">
          Complete your payment
        </h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
          Order <span className="font-mono">{order.number}</span>
        </p>

        <form className="mt-8 space-y-4" onSubmit={pay}>
          <div ref={mountRef} />

          {error && <p className="text-sm text-red-600">{error}</p>}

          <Button
            type="submit"
            disabled={!ready || submitting}
            className="w-full"
          >
            {submitting ? 'Processing...' : 'Pay now'}
          </Button>
        </form>
      </div>
    </>
  );
}

export default StripePayment;
