import { usePage } from '@inertiajs/react';
import BrandIcon from '@/components/shop/brand-icon';
import { cn } from '@/lib/utils';

export default function BrandLogo({ className }: { className?: string }) {
  const { name } = usePage<{ name: string }>().props;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 text-black dark:text-white',
        className,
      )}
    >
      <BrandIcon className="size-5 text-primary" />
      <span className="text-lg font-semibold tracking-tight">{name}</span>
    </span>
  );
}
