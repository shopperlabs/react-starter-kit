import type {
  Stripe,
  StripeElements,
  StripePaymentElement,
} from '@stripe/stripe-js';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { stripe } from '@/lib/stripe';

type Options = {
  publishableKey: string;
  clientSecret: string;
  appearance?: 'stripe' | 'night' | 'flat' | 'auto';
};

/**
 * Mounts a Stripe PaymentElement into a target DOM node and exposes a confirm helper.
 */
export function useStripeElements(
  options: Options,
  mountRef: RefObject<HTMLElement | null>,
) {
  const [ready, setReady] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const stripeRef = useRef<Stripe | null>(null);
  const elementsRef = useRef<StripeElements | null>(null);
  const paymentElementRef = useRef<StripePaymentElement | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const instance = await stripe(options.publishableKey);
      if (cancelled) return;

      if (!instance) {
        setError('Unable to load Stripe.');
        return;
      }

      stripeRef.current = instance;
      elementsRef.current = instance.elements({
        clientSecret: options.clientSecret,
        appearance: { theme: options.appearance ?? 'stripe' },
      });

      const node = mountRef.current;
      if (!node) {
        setError('Stripe mount target not found.');
        return;
      }

      paymentElementRef.current = elementsRef.current.create('payment');
      paymentElementRef.current.mount(node);
      paymentElementRef.current.on('ready', () => setReady(true));
    })();

    return () => {
      cancelled = true;
      paymentElementRef.current?.unmount();
      paymentElementRef.current?.destroy();
      paymentElementRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [options.clientSecret, options.publishableKey]);

  async function confirm(returnUrl: string): Promise<void> {
    if (!stripeRef.current || !elementsRef.current) {
      setError('Stripe is not ready.');
      return;
    }

    setSubmitting(true);
    setError(null);

    const result = await stripeRef.current.confirmPayment({
      elements: elementsRef.current,
      confirmParams: { return_url: returnUrl },
    });

    setSubmitting(false);

    if (result.error) {
      setError(result.error.message ?? 'Payment failed.');
    }
  }

  return { ready, submitting, error, confirm };
}
