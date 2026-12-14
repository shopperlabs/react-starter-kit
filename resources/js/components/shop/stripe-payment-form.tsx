import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from '@stripe/react-stripe-js';
import { Lock } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useShop } from '@/hooks/use-shop';
import { formatMoney } from '@/lib/format';
import { stripe } from '@/lib/stripe';

type Props = {
  clientSecret: string;
  publishableKey: string;
  returnUrl: string;
  total?: number;
  currency: string;
};

export default function StripePaymentForm({
  clientSecret,
  publishableKey,
  ...props
}: Props) {
  const dark = document.documentElement.classList.contains('dark');

  return (
    <Elements
      stripe={stripe(publishableKey)}
      options={{
        clientSecret,
        appearance: {
          theme: dark ? 'night' : 'stripe',
          variables: { colorPrimary: '#0d9488' },
        },
      }}
    >
      <PaymentForm {...props} />
    </Elements>
  );
}

function PaymentForm({
  returnUrl,
  total,
  currency,
}: Pick<Props, 'returnUrl' | 'total' | 'currency'>) {
  const stripe = useStripe();
  const elements = useElements();
  const { taxLabel } = useShop();
  const [ready, setReady] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  async function pay(): Promise<void> {
    if (!stripe || !elements) {
      return;
    }

    setSubmitting(true);
    setError(null);

    // Only returns on failure: on success Stripe redirects to the return URL.
    const result = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: returnUrl },
    });

    setSubmitting(false);
    setError(result.error.message ?? 'Payment failed.');
  }

  return (
    <div className="space-y-4">
      <div className="min-h-[240px]">
        <PaymentElement
          onReady={() => setReady(true)}
          onLoadError={() => setError('Unable to load the payment form.')}
        />
      </div>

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
          <Button type="button" disabled={!ready || submitting} onClick={pay}>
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
