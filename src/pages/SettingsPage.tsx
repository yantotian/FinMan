import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, Lock, Moon, Save, Sun, User } from 'lucide-react';
import { useTheme } from 'next-themes';
import { toast } from 'sonner';
import PageMeta from '@/components/common/PageMeta';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/db/supabase';
import { updateProfile } from '@/services/api';
import { CURRENCIES, DEFAULT_CURRENCY } from '@/lib/format';
import { cn } from '@/lib/utils';

interface ProfileForm {
  display_name: string;
  phone: string;
  currency: string;
}

export default function SettingsPage() {
  const { user, profile, profileLoading, refreshProfile } = useAuth();
  const { resolvedTheme, setTheme } = useTheme();

  const [form, setForm] = useState<ProfileForm>({
    display_name: '',
    phone: '',
    currency: DEFAULT_CURRENCY,
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setForm({
      display_name: profile.display_name ?? '',
      phone: profile.phone ?? '',
      currency: profile.currency ?? DEFAULT_CURRENCY,
    });
  }, [profile?.id, profile?.display_name, profile?.phone, profile?.currency]);

  const activeTheme = resolvedTheme === 'dark' ? 'dark' : 'light';

  const handleProfileSave = async (event: FormEvent) => {
    event.preventDefault();
    if (!user) return;
    setSavingProfile(true);
    try {
      await updateProfile(user.id, {
        display_name: form.display_name.trim() || null,
        phone: form.phone.trim() || null,
        currency: form.currency,
      });
      await refreshProfile();
      toast.success('Settings saved');
    } catch (error) {
      toast.error(`Could not save settings: ${(error as Error).message}`);
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSave = async (event: FormEvent) => {
    event.preventDefault();
    setPasswordError(null);

    if (newPassword.length < 8) {
      setPasswordError('Use at least 8 characters for your new password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match.');
      return;
    }

    setSavingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Password updated');
    } catch (error) {
      toast.error(`Could not update password: ${(error as Error).message}`);
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <>
      <PageMeta title="Settings · Personal Finance Monitor" description="Manage your account settings" />
      <PageHeader
        eyebrow="Account"
        title="Settings"
        description="Manage your profile, display preferences, and sign-in credentials."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <User className="h-4 w-4" aria-hidden="true" />
              Profile details
            </CardTitle>
            <CardDescription>
              Your display name and preferred currency across the ledger.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleProfileSave} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="displayName">Display name</Label>
                <Input
                  id="displayName"
                  value={form.display_name}
                  onChange={(event) => setForm({ ...form, display_name: event.target.value })}
                  placeholder="Owner"
                  disabled={profileLoading || savingProfile}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="settingsEmail">Username / login email</Label>
                <Input
                  id="settingsEmail"
                  value={profile?.email ?? ''}
                  readOnly
                  className="bg-muted text-muted-foreground"
                />
                <p className="text-xs text-muted-foreground">
                  This address is your username login and cannot be changed from settings.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone">Phone (optional)</Label>
                <Input
                  id="phone"
                  type="tel"
                  value={form.phone}
                  onChange={(event) => setForm({ ...form, phone: event.target.value })}
                  placeholder="Optional contact number"
                  disabled={profileLoading || savingProfile}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="settingsCurrency">Display currency</Label>
                <Select
                  value={form.currency}
                  onValueChange={(value) => setForm({ ...form, currency: value })}
                  disabled={profileLoading || savingProfile}
                >
                  <SelectTrigger id="settingsCurrency" className="w-full">
                    <SelectValue placeholder="Select currency" />
                  </SelectTrigger>
                  <SelectContent>
                    {CURRENCIES.map((option) => (
                      <SelectItem key={option.code} value={option.code}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Button type="submit" disabled={profileLoading || savingProfile}>
                {savingProfile ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                Save changes
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Appearance</CardTitle>
              <CardDescription>Choose how the ledger looks on this device.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-3" role="group" aria-label="Theme">
                {(['light', 'dark'] as const).map((option) => {
                  const Icon = option === 'light' ? Sun : Moon;
                  const selected = activeTheme === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setTheme(option)}
                      className={cn(
                        'flex items-center justify-center gap-2 rounded-md border px-4 py-3 text-sm font-medium transition-colors',
                        selected
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border bg-background text-muted-foreground hover:bg-muted',
                      )}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      {option === 'light' ? 'Light' : 'Dark'}
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Lock className="h-4 w-4" aria-hidden="true" />
                Password
              </CardTitle>
              <CardDescription>Update your sign-in password. Minimum 8 characters.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handlePasswordSave} className="space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="newPassword">New password</Label>
                  <Input
                    id="newPassword"
                    name="newPassword"
                    type="password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    disabled={savingPassword}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="confirmNewPassword">Confirm new password</Label>
                  <Input
                    id="confirmNewPassword"
                    name="confirmNewPassword"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    disabled={savingPassword}
                  />
                </div>

                {passwordError ? (
                  <p
                    role="alert"
                    className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                  >
                    {passwordError}
                  </p>
                ) : null}

                <Button type="submit" disabled={savingPassword}>
                  {savingPassword ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Lock className="mr-2 h-4 w-4" />}
                  Update password
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
