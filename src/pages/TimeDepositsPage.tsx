import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarClock, Landmark, Loader2, Pencil, PiggyBank, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import PageMeta from '@/components/common/PageMeta';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/EmptyState';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAuth } from '@/contexts/AuthContext';
import { createDeposit, deleteDeposit, listDeposits, updateDeposit } from '@/services/api';
import type { DepositStatus, TimeDeposit } from '@/types/types';
import { DEPOSIT_STATUS_LABEL, depositPayout, depositTotals } from '@/lib/derive';
import {
  DEFAULT_CURRENCY,
  daysUntil,
  formatCurrency,
  formatDate,
  formatPercent,
  todayISO,
} from '@/lib/format';
import { cn } from '@/lib/utils';

const STATUSES: DepositStatus[] = ['active', 'matured', 'withdrawn'];

interface DepositForm {
  institution: string;
  label: string;
  principal: string;
  interest_rate: string;
  placement_date: string;
  maturity_date: string;
  status: DepositStatus;
  notes: string;
}

const EMPTY_FORM: DepositForm = {
  institution: '',
  label: '',
  principal: '',
  interest_rate: '',
  placement_date: todayISO(),
  maturity_date: '',
  status: 'active',
  notes: '',
};

function maturityLabel(maturityDate: string): string {
  const days = daysUntil(maturityDate);
  if (days === null) return '—';
  if (days === 0) return 'Matures today';
  if (days > 0) return `Matures in ${days} ${days === 1 ? 'day' : 'days'}`;
  return `Matured ${Math.abs(days)} ${Math.abs(days) === 1 ? 'day' : 'days'} ago`;
}

export default function TimeDepositsPage() {
  const { profile } = useAuth();
  const currency = profile?.currency ?? DEFAULT_CURRENCY;

  const [deposits, setDeposits] = useState<TimeDeposit[]>([]);
  const [loading, setLoading] = useState(true);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<TimeDeposit | null>(null);
  const [form, setForm] = useState<DepositForm>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<TimeDeposit | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setDeposits(await listDeposits());
    } catch (error) {
      toast.error(`Could not load your time deposits: ${(error as Error).message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const totals = useMemo(() => depositTotals(deposits), [deposits]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setDialogOpen(true);
  };

  const openEdit = (deposit: TimeDeposit) => {
    setEditing(deposit);
    setForm({
      institution: deposit.institution,
      label: deposit.label ?? '',
      principal: String(deposit.principal),
      interest_rate: String(deposit.interest_rate),
      placement_date: deposit.placement_date,
      maturity_date: deposit.maturity_date,
      status: deposit.status,
      notes: deposit.notes ?? '',
    });
    setFormError(null);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    setFormError(null);

    if (!form.institution.trim()) {
      setFormError('Enter the bank or institution name.');
      return;
    }
    if (!form.placement_date || !form.maturity_date) {
      setFormError('Both the placement and maturity dates are required.');
      return;
    }
    if (form.maturity_date < form.placement_date) {
      setFormError('The maturity date cannot be earlier than the placement date.');
      return;
    }

    const principal = Number(form.principal || 0);
    const rate = Number(form.interest_rate || 0);
    if (!Number.isFinite(principal) || principal < 0) {
      setFormError('The principal must be zero or a positive number.');
      return;
    }
    if (!Number.isFinite(rate) || rate < 0) {
      setFormError('The interest rate must be zero or a positive number.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        institution: form.institution.trim(),
        label: form.label.trim() || null,
        principal,
        interest_rate: rate,
        placement_date: form.placement_date,
        maturity_date: form.maturity_date,
        status: form.status,
        notes: form.notes.trim() || null,
      };

      if (editing) {
        await updateDeposit(editing.id, payload);
        toast.success('Time deposit updated');
      } else {
        await createDeposit(payload);
        toast.success('Time deposit added');
      }

      setDialogOpen(false);
      await load();
    } catch (error) {
      setFormError((error as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    try {
      await deleteDeposit(pendingDelete.id);
      toast.success('Time deposit removed');
      setPendingDelete(null);
      await load();
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  return (
    <>
      <PageMeta
        title="Time deposits · Personal Finance Monitor"
        description="Track locked principal, interest rates and maturity dates."
      />
      <PageHeader
        eyebrow="Locked savings"
        title="Time deposits"
        description="Money placed on a fixed term. The expected payout uses simple interest over the actual number of days in the term."
        actions={
          <Button onClick={openCreate}>
            <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
            Add deposit
          </Button>
        }
      />

      {loading ? (
        <div className="flex min-h-[40vh] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-label="Loading" />
        </div>
      ) : deposits.length === 0 ? (
        <EmptyState
          icon={PiggyBank}
          title="No time deposits yet"
          description="Add a fixed-term placement to track its principal, interest and maturity date."
          action={<Button onClick={openCreate}>Add your first deposit</Button>}
        />
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Principal placed
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="ed-figure text-2xl">{formatCurrency(totals.principal, currency)}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {totals.activeCount} active {totals.activeCount === 1 ? 'deposit' : 'deposits'}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Expected at maturity
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="ed-figure text-2xl">
                  {formatCurrency(totals.expectedPayout, currency)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Interest {formatCurrency(totals.expectedPayout - totals.principal, currency)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Next maturity
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="ed-figure text-2xl">
                  {totals.nextMaturity ? formatDate(totals.nextMaturity.maturity_date) : '—'}
                </p>
                <p className="mt-1 truncate text-xs text-muted-foreground">
                  {totals.nextMaturity
                    ? `${totals.nextMaturity.institution} · ${maturityLabel(totals.nextMaturity.maturity_date)}`
                    : 'No active placements'}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Total placements
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="ed-figure text-2xl">{deposits.length}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Including matured and withdrawn
                </p>
              </CardContent>
            </Card>
          </div>

          <section>
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border pb-3">
              <h2 className="text-lg text-balance">Placements</h2>
              <p className="text-xs text-muted-foreground">Sorted by maturity date</p>
            </div>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {deposits.map((deposit) => {
                const payout = depositPayout(deposit);
                const interest = payout - Number(deposit.principal);
                return (
                  <Card key={deposit.id} className="flex h-full flex-col">
                    <CardHeader className="pb-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <CardTitle className="truncate text-base">{deposit.institution}</CardTitle>
                          <p className="mt-1 truncate text-xs text-muted-foreground">
                            {deposit.label || 'Time deposit'}
                            {Number(deposit.interest_rate) > 0
                              ? ` · ${formatPercent(Number(deposit.interest_rate))} p.a.`
                              : ''}
                          </p>
                        </div>
                        <Badge
                          variant="outline"
                          className={cn(
                            'shrink-0 whitespace-nowrap',
                            deposit.status === 'active'
                              ? 'border-success/40 bg-success/10 text-success'
                              : 'border-border bg-muted text-muted-foreground',
                          )}
                        >
                          {DEPOSIT_STATUS_LABEL[deposit.status] ?? deposit.status}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col">
                      <div className="flex items-end justify-between gap-3">
                        <div className="min-w-0">
                          <p className="ed-meta">Principal</p>
                          <p className="ed-figure mt-1 text-2xl">
                            {formatCurrency(Number(deposit.principal), currency)}
                          </p>
                        </div>
                        <div className="min-w-0 text-right">
                          <p className="ed-meta">At maturity</p>
                          <p className="mt-1 text-sm font-medium">
                            {formatCurrency(payout, currency)}
                          </p>
                          <p className="text-xs text-success">
                            +{formatCurrency(interest, currency)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-border pt-3 text-xs">
                        <div className="min-w-0">
                          <p className="ed-meta">Placed</p>
                          <p className="mt-1 truncate font-medium">
                            {formatDate(deposit.placement_date)}
                          </p>
                        </div>
                        <div className="min-w-0 text-right">
                          <p className="ed-meta">Matures</p>
                          <p className="mt-1 truncate font-medium">
                            {formatDate(deposit.maturity_date)}
                          </p>
                        </div>
                      </div>

                      <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
                        <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">{maturityLabel(deposit.maturity_date)}</span>
                      </p>

                      <div className="mt-auto flex gap-2 pt-5">
                        <Button
                          variant="secondary"
                          size="sm"
                          className="flex-1"
                          onClick={() => openEdit(deposit)}
                        >
                          <Pencil className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
                          Edit deposit
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setPendingDelete(deposit)}
                          aria-label={`Delete ${deposit.institution} deposit`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </section>
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90dvh] max-w-[calc(100%-2rem)] overflow-y-auto md:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit time deposit' : 'Add time deposit'}</DialogTitle>
            <DialogDescription>
              Record the principal, rate and term. The expected payout is calculated for you.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="dep-institution">Institution</Label>
                <Input
                  id="dep-institution"
                  value={form.institution}
                  onChange={(event) => setForm({ ...form, institution: event.target.value })}
                  placeholder="e.g. BDO"
                  className="px-3"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="dep-label">Label</Label>
                <Input
                  id="dep-label"
                  value={form.label}
                  onChange={(event) => setForm({ ...form, label: event.target.value })}
                  placeholder="Optional — e.g. 12-month rollover"
                  className="px-3"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="dep-principal">Principal</Label>
                <Input
                  id="dep-principal"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={form.principal}
                  onChange={(event) => setForm({ ...form, principal: event.target.value })}
                  placeholder="0.00"
                  className="px-3"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="dep-rate">Interest rate % p.a.</Label>
                <Input
                  id="dep-rate"
                  type="number"
                  min="0"
                  step="0.001"
                  inputMode="decimal"
                  value={form.interest_rate}
                  onChange={(event) => setForm({ ...form, interest_rate: event.target.value })}
                  placeholder="0.000"
                  className="px-3"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="dep-placed">Placement date</Label>
                <Input
                  id="dep-placed"
                  type="date"
                  value={form.placement_date}
                  onChange={(event) => setForm({ ...form, placement_date: event.target.value })}
                  className="px-3"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="dep-maturity">Maturity date</Label>
                <Input
                  id="dep-maturity"
                  type="date"
                  value={form.maturity_date}
                  onChange={(event) => setForm({ ...form, maturity_date: event.target.value })}
                  className="px-3"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="dep-status">Status</Label>
              <Select
                value={form.status}
                onValueChange={(value) => setForm({ ...form, status: value as DepositStatus })}
              >
                <SelectTrigger id="dep-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUSES.map((status) => (
                    <SelectItem key={status} value={status}>
                      {DEPOSIT_STATUS_LABEL[status]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="dep-notes">Notes</Label>
              <Textarea
                id="dep-notes"
                value={form.notes}
                onChange={(event) => setForm({ ...form, notes: event.target.value })}
                placeholder="Optional — certificate number, rollover instructions"
                className="px-3"
                rows={3}
              />
            </div>

            {formError ? (
              <p role="alert" className="text-sm text-destructive">
                {formError}
              </p>
            ) : null}
          </div>

          <DialogFooter className="gap-2">
            <Button variant="secondary" onClick={() => setDialogOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save changes' : 'Add deposit'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={pendingDelete !== null} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <AlertDialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this time deposit?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete
                ? `The ${formatCurrency(Number(pendingDelete.principal), currency)} placement at ${pendingDelete.institution} will be deleted. This cannot be undone.`
                : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Delete deposit</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
