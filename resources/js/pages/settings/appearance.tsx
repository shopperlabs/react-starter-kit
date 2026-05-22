import { Head } from '@inertiajs/react';
import AppearanceTabs from '@/components/appearance-tabs';

export default function Appearance() {
  return (
    <>
      <Head title="Appearance settings" />

      <h1 className="sr-only">Appearance settings</h1>

      <div className="space-y-6">
        <div className="space-y-1">
          <h2 className="text-lg font-medium text-zinc-900 dark:text-white">
            Appearance
          </h2>
          <p className="text-sm text-zinc-500">
            Update the appearance settings for your account
          </p>
        </div>
        <AppearanceTabs />
      </div>
    </>
  );
}
