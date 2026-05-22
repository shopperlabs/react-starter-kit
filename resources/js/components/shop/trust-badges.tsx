import { MessageCircle, RotateCcw, ShieldCheck, Truck } from 'lucide-react';

const badges = [
  { Icon: Truck, title: 'Free Shipping', description: 'On orders over $50' },
  {
    Icon: ShieldCheck,
    title: 'Secure Payment',
    description: '100% secure checkout',
  },
  {
    Icon: RotateCcw,
    title: 'Easy Returns',
    description: '30-day return policy',
  },
  {
    Icon: MessageCircle,
    title: '24/7 Support',
    description: 'Dedicated support',
  },
];

export default function TrustBadges() {
  return (
    <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
      {badges.map(({ Icon, title, description }) => (
        <div key={title} className="flex flex-col items-center text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800">
            <Icon className="size-6 text-zinc-600 dark:text-zinc-400" />
          </div>
          <h3 className="font-heading mt-3 text-sm font-medium text-zinc-900 dark:text-white">
            {title}
          </h3>
          <p className="mt-1 text-xs text-zinc-500">{description}</p>
        </div>
      ))}
    </div>
  );
}
