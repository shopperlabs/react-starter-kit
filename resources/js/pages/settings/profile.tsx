import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import PasswordInput from '@/components/password-input';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import * as profileRoutes from '@/routes/profile';
import * as verification from '@/routes/verification';

type GenderOption = { value: string; label: string };

type Props = {
  mustVerifyEmail: boolean;
  status?: string;
  genders: GenderOption[];
};

function Profile({ mustVerifyEmail, status, genders }: Props) {
  const page = usePage();
  const user = page.props.auth?.user as {
    first_name?: string;
    last_name?: string;
    email?: string;
    gender?: string | null;
    email_verified_at?: string | null;
  } | null;

  const form = useForm({
    first_name: user?.first_name ?? '',
    last_name: user?.last_name ?? '',
    gender: user?.gender ?? '',
    email: user?.email ?? '',
  });

  const hasUnverifiedEmail = mustVerifyEmail && !user?.email_verified_at;

  const [deleteOpen, setDeleteOpen] = useState(false);
  const deleteForm = useForm({ password: '' });

  function submit(e: React.FormEvent): void {
    e.preventDefault();
    form.patch(profileRoutes.update.url(), { preserveScroll: true });
  }

  function openDelete(): void {
    deleteForm.reset();
    deleteForm.clearErrors();
    setDeleteOpen(true);
  }

  function confirmDelete(e: React.FormEvent): void {
    e.preventDefault();
    deleteForm.delete(profileRoutes.destroy.url(), {
      preserveScroll: true,
      onSuccess: () => setDeleteOpen(false),
      onError: () => deleteForm.reset('password'),
    });
  }

  return (
    <>
      <Head title="Profile settings" />

      <div className="space-y-1">
        <h2 className="text-lg font-medium text-zinc-900 dark:text-white">
          Profile
        </h2>
        <p className="text-sm text-zinc-500">
          Update your name and email address
        </p>
      </div>

      <form className="my-6 w-full max-w-lg space-y-6" onSubmit={submit}>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="last_name">Last name</Label>
            <Input
              id="last_name"
              type="text"
              value={form.data.last_name}
              onChange={(e) => form.setData('last_name', e.target.value)}
              required
              autoComplete="family-name"
            />
            {form.errors.last_name && (
              <p className="mt-1 text-xs text-red-600">
                {form.errors.last_name}
              </p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="first_name">First name</Label>
            <Input
              id="first_name"
              type="text"
              value={form.data.first_name}
              onChange={(e) => form.setData('first_name', e.target.value)}
              required
              autoComplete="given-name"
            />
            {form.errors.first_name && (
              <p className="mt-1 text-xs text-red-600">
                {form.errors.first_name}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="gender">Gender</Label>
          <Select
            value={form.data.gender ?? ''}
            onValueChange={(v) => form.setData('gender', v)}
          >
            <SelectTrigger id="gender" aria-label="Gender" className="w-full">
              <SelectValue placeholder="Select gender" />
            </SelectTrigger>
            <SelectContent>
              {genders.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {form.errors.gender && (
            <p className="mt-1 text-xs text-red-600">{form.errors.gender}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            value={form.data.email}
            onChange={(e) => form.setData('email', e.target.value)}
            required
            autoComplete="email"
          />
          {form.errors.email && (
            <p className="mt-1 text-xs text-red-600">{form.errors.email}</p>
          )}

          {hasUnverifiedEmail && (
            <div className="mt-4">
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                Your email address is unverified.{' '}
                <Link
                  href={verification.send.url()}
                  method="post"
                  as="button"
                  className="text-zinc-900 underline dark:text-white"
                >
                  Click here to re-send the verification email.
                </Link>
              </p>
              {status === 'verification-link-sent' && (
                <p className="mt-2 text-sm font-medium text-green-600 dark:text-green-400">
                  A new verification link has been sent to your email address.
                </p>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-4">
          <Button type="submit" disabled={form.processing}>
            Save
          </Button>
          {form.recentlySuccessful && (
            <p className="text-sm text-zinc-500">Saved.</p>
          )}
        </div>
      </form>

      <div className="mt-10 max-w-lg space-y-3">
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
          Delete account
        </h3>
        <p className="text-sm text-zinc-500">
          Delete your account and all of its resources
        </p>
        <Button type="button" variant="destructive" onClick={openDelete}>
          Delete account
        </Button>
      </div>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogTitle className="text-lg font-semibold text-zinc-900 dark:text-white">
            Are you sure you want to delete your account?
          </DialogTitle>
          <p className="mt-2 text-sm text-zinc-500">
            Once your account is deleted, all of its resources and data will be
            permanently deleted. Please enter your password to confirm you would
            like to permanently delete your account.
          </p>
          <form className="mt-6 space-y-4" onSubmit={confirmDelete}>
            <div className="space-y-2">
              <Label htmlFor="delete_password">Password</Label>
              <PasswordInput
                id="delete_password"
                autoComplete="current-password"
                value={deleteForm.data.password}
                onChange={(e) => deleteForm.setData('password', e.target.value)}
              />
              {deleteForm.errors.password && (
                <p className="text-xs text-red-600">
                  {deleteForm.errors.password}
                </p>
              )}
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDeleteOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={deleteForm.processing}
              >
                Delete account
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default Profile;
