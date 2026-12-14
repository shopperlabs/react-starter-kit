import { router } from '@inertiajs/react';
import { useEffect } from 'react';
import { toast } from 'sonner';
import type { FlashToast } from '@/types/ui';

let pending: FlashToast | undefined;
let show = (data: FlashToast): void => {
  pending = data;
};

router.on('flash', (event) => {
  const data = (event as CustomEvent).detail?.flash?.toast as
    | FlashToast
    | undefined;

  if (data) {
    show(data);
  }
});

export function useFlashToast(): void {
  useEffect(() => {
    show = (data) => toast[data.type](data.message);

    if (pending) {
      show(pending);
      pending = undefined;
    }

    return () => {
      show = (data) => {
        pending = data;
      };
    };
  }, []);
}
