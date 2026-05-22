import { type HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export default function Card({
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className="rounded-xl bg-zinc-50 p-1 shadow ring-1 ring-zinc-200/25 dark:bg-zinc-900 dark:ring-white/10"
      {...rest}
    >
      <div
        className={cn(
          'rounded-lg bg-white p-3 ring-1 ring-zinc-200 dark:bg-zinc-800 dark:ring-white/10',
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}
