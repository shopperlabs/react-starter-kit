import { type HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export default function Container({
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('mx-auto max-w-7xl px-4 sm:px-6', className)} {...rest}>
      {children}
    </div>
  );
}
