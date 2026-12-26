import { useState } from 'react';
import { toast } from 'sonner';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/contexts/AuthContext';
import { updateProfile } from '@/services/api';
import { CURRENCIES, DEFAULT_CURRENCY } from '@/lib/format';

export function CurrencySelect() {
  const { user, profile, refreshProfile } = useAuth();
  const [saving, setSaving] = useState(false);
  const currency = profile?.currency ?? DEFAULT_CURRENCY;

  const handleChange = async (next: string) => {
    if (!user || next === currency) return;
    setSaving(true);
    try {
      await updateProfile(user.id, { currency: next });
      await refreshProfile();
      toast.success(`Display currency set to ${next}`);
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Select value={currency} onValueChange={handleChange} disabled={saving}>
      <SelectTrigger className="h-9 w-full bg-background text-sm" aria-label="Display currency">
        <SelectValue placeholder="Currency" />
      </SelectTrigger>
      <SelectContent>
        {CURRENCIES.map((option) => (
          <SelectItem key={option.code} value={option.code}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
