import { useMemo, useState } from 'react';
import Card from '@/components/shop/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { useShop } from '@/hooks/use-shop';
import type { CountryByZoneData } from '@/types/shop';

export default function ZoneSelector() {
  const { zone, availableZones, changeZone } = useShop();
  const [open, setOpen] = useState(!zone && availableZones.length > 1);
  const [previous, setPrevious] = useState({ zone, availableZones });

  if (previous.zone !== zone || previous.availableZones !== availableZones) {
    setPrevious({ zone, availableZones });

    if (!zone && availableZones.length > 1) {
      setOpen(true);
    }
  }

  const grouped = useMemo<Record<string, CountryByZoneData[]>>(() => {
    return availableZones.reduce<Record<string, CountryByZoneData[]>>(
      (acc, country) => {
        const key = country.zoneName;
        (acc[key] ??= []).push(country);

        return acc;
      },
      {},
    );
  }, [availableZones]);

  const currentCountry = availableZones.find(
    (c) => c.countryCode === zone?.country_code,
  );

  function select(country: CountryByZoneData): void {
    setOpen(false);
    changeZone(country.countryCode);
  }

  return (
    <div>
      {zone && (
        <div className="flex items-center">
          <p className="text-sm/5 text-zinc-700 dark:text-zinc-300">
            Shipping to :
          </p>
          <button
            type="button"
            className="group ml-4 flex items-center font-medium hover:text-zinc-950 dark:hover:text-white"
            onClick={() => setOpen(true)}
          >
            {currentCountry && (
              <img
                src={currentCountry.countryFlag}
                alt=""
                className="block h-auto w-5 shrink-0"
              />
            )}
            <span className="ml-2 block text-sm font-medium underline">
              {zone.country_name}
            </span>
          </button>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="border-0 bg-transparent p-0 shadow-none sm:max-w-lg">
          <Card className="space-y-4">
            <DialogTitle className="font-heading text-lg font-semibold text-zinc-900 dark:text-white">
              Select your country
            </DialogTitle>

            {zone && (
              <DialogDescription className="text-sm text-zinc-600 dark:text-zinc-400">
                Currently shipping to:{' '}
                <span className="font-semibold text-zinc-900 dark:text-white">
                  {zone.country_name}
                </span>
              </DialogDescription>
            )}

            <DialogDescription className="text-sm text-zinc-600 dark:text-zinc-400">
              Changing your country may update prices and currency.
            </DialogDescription>

            <div className="mt-4 max-h-96 divide-y divide-zinc-200 overflow-y-auto dark:divide-zinc-700">
              {Object.entries(grouped).map(([zoneName, countries]) => (
                <div key={zoneName} className="py-4">
                  <h4 className="text-sm font-medium text-zinc-900 dark:text-white">
                    {zoneName}
                  </h4>
                  <ul role="listbox" className="mt-2 space-y-1">
                    {countries.map((country) => (
                      <li key={country.countryId}>
                        <button
                          type="button"
                          className={[
                            'flex w-full items-center rounded-lg px-3 py-2 text-sm transition',
                            zone?.country_code === country.countryCode
                              ? 'bg-zinc-100 font-medium text-zinc-900 dark:bg-zinc-800 dark:text-white'
                              : 'text-zinc-600 hover:bg-zinc-50 dark:text-zinc-400 dark:hover:bg-zinc-800/50',
                          ].join(' ')}
                          onClick={() => select(country)}
                        >
                          <img
                            src={country.countryFlag}
                            alt=""
                            className="block h-auto w-5 shrink-0 rounded-xs"
                          />
                          <span className="ml-2">{country.countryName}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Card>
        </DialogContent>
      </Dialog>
    </div>
  );
}
