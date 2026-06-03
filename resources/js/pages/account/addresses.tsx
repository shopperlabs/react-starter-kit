import { Head, router, useForm } from '@inertiajs/react';
import {
  Check,
  CreditCard,
  MoreHorizontal,
  Trash2,
  Truck,
} from 'lucide-react';
import { useState } from 'react';
import Card from '@/components/shop/card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import AddressController from '@/actions/App/Http/Controllers/Account/AddressController';
import { AddressType, type Address } from '@/types/shop';

type CountryOption = { id: number; name: string; cca2: string };

type AddressForm = {
  first_name: string;
  last_name: string;
  street_address: string;
  street_address_plus: string;
  postal_code: string;
  city: string;
  state: string;
  phone_number: string;
  country_id: number | null;
  type: AddressType;
};

type Props = {
  addresses: Address[];
  countries: CountryOption[];
};

const defaults: AddressForm = {
  first_name: '',
  last_name: '',
  street_address: '',
  street_address_plus: '',
  postal_code: '',
  city: '',
  state: '',
  phone_number: '',
  country_id: null,
  type: AddressType.SHIPPING,
};

function AccountAddresses({ addresses, countries }: Props) {
  const [editing, setEditing] = useState<Address | null>(null);
  const [open, setOpen] = useState(false);

  const form = useForm<AddressForm>({ ...defaults });

  function startCreate(): void {
    setEditing(null);
    form.setData({ ...defaults });
    setOpen(true);
  }

  function startEdit(address: Address): void {
    setEditing(address);
    form.setData({
      first_name: address.first_name ?? '',
      last_name: address.last_name,
      street_address: address.street_address,
      street_address_plus: address.street_address_plus ?? '',
      postal_code: address.postal_code,
      city: address.city,
      state: address.state ?? '',
      phone_number: address.phone_number ?? '',
      country_id: address.country_id,
      type: address.type,
    });
    setOpen(true);
  }

  function submit(e: React.FormEvent): void {
    e.preventDefault();
    const opts = {
      preserveScroll: true,
      onSuccess: () => {
        setOpen(false);
        setEditing(null);
        form.reset();
      },
    };
    if (editing) {
      form.patch(AddressController.update.url(editing.id), opts);
    } else {
      form.post(AddressController.store.url(), opts);
    }
  }

  function destroy(address: Address): void {
    if (!window.confirm('Do you really want to delete this address?')) return;
    router.delete(AddressController.destroy.url(address.id), {
      preserveScroll: true,
    });
  }

  function setDefaultShipping(address: Address): void {
    router.patch(
      AddressController.setDefaultShipping.url(address.id),
      {},
      { preserveScroll: true },
    );
  }

  function setDefaultBilling(address: Address): void {
    router.patch(
      AddressController.setDefaultBilling.url(address.id),
      {},
      { preserveScroll: true },
    );
  }

  return (
    <>
      <Head title="My Addresses" />

      <div>
        <h1 className="font-heading text-2xl font-bold text-zinc-900 dark:text-white">
          My Addresses
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          View and update your delivery and billing addresses.
        </p>
      </div>

      <div className="mt-8 space-y-8">
        <Button
          type="button"
          variant="outline"
          className="w-full sm:w-auto"
          onClick={startCreate}
        >
          Add address
        </Button>

        {addresses.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {addresses.map((address) => (
              <Card key={address.id} className="flex flex-col justify-between">
                <div className="flex flex-col gap-4">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="font-heading text-sm font-medium text-zinc-900 dark:text-white">
                      {address.first_name} {address.last_name}
                    </h4>
                    {address.type === AddressType.BILLING && (
                      <span className="inline-flex shrink-0 items-center rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-700 dark:text-zinc-200">
                        Billing
                      </span>
                    )}
                  </div>

                  <address className="flex flex-col text-sm text-zinc-500 not-italic">
                    <span>
                      {address.street_address}
                      {address.street_address_plus && (
                        <span>, {address.street_address_plus}</span>
                      )}
                    </span>
                    <span>
                      {address.postal_code}, {address.city}
                    </span>
                    {address.country && <span>{address.country.name}</span>}
                  </address>

                  <div className="space-y-1">
                    {address.shipping_default && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-700 dark:text-zinc-200">
                        <Check className="size-3" aria-hidden="true" />
                        Default shipping
                      </span>
                    )}
                    {address.billing_default && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-700 dark:text-zinc-200">
                        <Check className="size-3" aria-hidden="true" />
                        Default billing
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2">
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() => destroy(address)}
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => startEdit(address)}
                  >
                    Edit
                  </Button>
                  {(!address.shipping_default || !address.billing_default) && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button type="button" size="sm" variant="outline">
                          <MoreHorizontal
                            className="size-3.5"
                            aria-hidden="true"
                          />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {!address.shipping_default && (
                          <DropdownMenuItem
                            onClick={() => setDefaultShipping(address)}
                          >
                            <Truck className="size-4" aria-hidden="true" />
                            Set as default shipping
                          </DropdownMenuItem>
                        )}
                        {!address.billing_default && (
                          <DropdownMenuItem
                            onClick={() => setDefaultBilling(address)}
                          >
                            <CreditCard
                              className="size-4"
                              aria-hidden="true"
                            />
                            Set as default billing
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <p className="text-sm text-zinc-500">
            You have not yet added any addresses.
          </p>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogTitle className="text-lg font-semibold text-zinc-900 dark:text-white">
            {editing ? 'Update address' : 'Add new address'}
          </DialogTitle>
          <form className="space-y-6" onSubmit={submit}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="first_name">First name</Label>
                <Input
                  id="first_name"
                  value={form.data.first_name}
                  onChange={(e) => form.setData('first_name', e.target.value)}
                  required
                />
                {form.errors.first_name && (
                  <p className="mt-1 text-xs text-red-600">
                    {form.errors.first_name}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="last_name">Last name</Label>
                <Input
                  id="last_name"
                  value={form.data.last_name}
                  onChange={(e) => form.setData('last_name', e.target.value)}
                  required
                />
                {form.errors.last_name && (
                  <p className="mt-1 text-xs text-red-600">
                    {form.errors.last_name}
                  </p>
                )}
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="street_address">Street address</Label>
                <Input
                  id="street_address"
                  value={form.data.street_address}
                  onChange={(e) =>
                    form.setData('street_address', e.target.value)
                  }
                  required
                />
                {form.errors.street_address && (
                  <p className="mt-1 text-xs text-red-600">
                    {form.errors.street_address}
                  </p>
                )}
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="street_address_plus">
                  Apartment, suite, etc.
                </Label>
                <Input
                  id="street_address_plus"
                  value={form.data.street_address_plus}
                  onChange={(e) =>
                    form.setData('street_address_plus', e.target.value)
                  }
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="city">City</Label>
                <Input
                  id="city"
                  value={form.data.city}
                  onChange={(e) => form.setData('city', e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="postal_code">Postal / Zip code</Label>
                <Input
                  id="postal_code"
                  value={form.data.postal_code}
                  onChange={(e) => form.setData('postal_code', e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="state">State / Province</Label>
                <Input
                  id="state"
                  value={form.data.state}
                  onChange={(e) => form.setData('state', e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="country_id">Country</Label>
                <Select
                  value={form.data.country_id?.toString() ?? ''}
                  onValueChange={(v) =>
                    form.setData('country_id', v ? Number(v) : null)
                  }
                >
                  <SelectTrigger
                    id="country_id"
                    aria-label="Country"
                    className="w-full"
                  >
                    <SelectValue placeholder="Select a country" />
                  </SelectTrigger>
                  <SelectContent>
                    {countries.map((country) => (
                      <SelectItem
                        key={country.id}
                        value={country.id.toString()}
                      >
                        {country.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {form.errors.country_id && (
                  <p className="mt-1 text-xs text-red-600">
                    {form.errors.country_id}
                  </p>
                )}
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="phone_number">Phone number</Label>
                <Input
                  id="phone_number"
                  value={form.data.phone_number}
                  onChange={(e) => form.setData('phone_number', e.target.value)}
                />
              </div>
              <fieldset className="space-y-2 sm:col-span-2">
                <legend className="text-sm font-medium text-zinc-900 dark:text-white">
                  Address type
                </legend>
                <div className="flex flex-wrap items-center gap-6 pt-1">
                  <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
                    <input
                      type="radio"
                      value={AddressType.SHIPPING}
                      checked={form.data.type === AddressType.SHIPPING}
                      onChange={() => form.setData('type', AddressType.SHIPPING)}
                      className="border-zinc-300 text-zinc-900 focus:ring-zinc-900 dark:border-zinc-600"
                    />
                    Shipping address
                  </label>
                  <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
                    <input
                      type="radio"
                      value={AddressType.BILLING}
                      checked={form.data.type === AddressType.BILLING}
                      onChange={() => form.setData('type', AddressType.BILLING)}
                      className="border-zinc-300 text-zinc-900 focus:ring-zinc-900 dark:border-zinc-600"
                    />
                    Billing address
                  </label>
                </div>
              </fieldset>
            </div>
            <div className="flex justify-end gap-3">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={form.processing}>
                Save
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default AccountAddresses;
