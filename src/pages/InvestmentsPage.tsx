import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, Pencil, Plus, Trash2, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';
import PageMeta from '@/components/common/PageMeta';
import { PageHeader } from '@/components/common/PageHeader';
import { EmptyState } from '@/components/common/EmptyState';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useAuth } from '@/contexts/AuthContext';
import {
  createInvestment,
  deleteInvestment,
  listInvestments,
  updateInvestment,
} from '@/services/api';
import type { AssetType, Investment } from '@/types/types';
import { ASSET_TYPE_LABEL, investmentTotals } from '@/lib/derive';
import {
  DEFAULT_CURRENCY,
  formatCurrency,
  formatNumber,
  formatPercent,
  formatSignedCurrency,
} from '@/lib/format';
import { cn } from '@/lib/utils';

const ASSET_TYPES: AssetType[] = ['stock', 'mutual_fund', 'uitf', 'crypto', 'bond', 'other'];

interface FormState {
  name: string;
  symbol: string;
  asset_type: AssetType;
  units: string;
  cost_basis: string;
  current_value: string;
  notes: string;
}

const EMPTY_FORM: FormState = {
  name: '',
  symbol: '',
  asset_type: 'stock',
  units: '',
  cost_basis: '',
  current_value: '',
  notes: '',
};

function toFormState(investment: Investment): FormState {
  return {
    name: investment.name,
    symbol: investment.symbol ?? '',
    asset_type: investment.asset_type,
    units: String(investment.units),
    cost_basis: String(investment.cost_basis),
    current_value: String(investment.current_value),
    notes: investment.notes ?? '',
  };
}

export default function InvestmentsPage() {
  const { profile } = useAuth();
  const currency = profile?.currency ?? DEFAULT_CURRENCY;

  const [holdings, setHoldings] = useState<Investment[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Investment | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Investment | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setHoldings(await listInvestments());
    } catch (error) {
      toast.error(`Could not load your holdings: ${(error as Error).message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const totals = useMemo(() => investmentTotals(holdings), [holdings]);

  const allocation = useMemo(() => {
    const byType = new Map<string, number>();
    for (const holding of holdings) {
      byType.set(holding.asset_type, (byType.get(holding.asset_type) ?? 0) + Number(holding.current_value) * Number(holding.units));
    }
    return Array.from(byType.entries())
      .map(([type, value]) => ({
        type,
        label: ASSET_TYPE_LABEL[type] ?? type,
        value,
        share: totals.currentValue > 0 ? (value / totals.currentValue) * 100 : 0,
      }))
      .sort((a, b) => b.value - a.value);
  }, [holdings, totals.currentValue]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setDialogOpen(true);
  };

  const openEdit = (investment: Investment) => {
    setEditing(investment);
    setForm(toFormState(investment));
    setFormError(null);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    setFormError(null);

    if (!form.name.trim()) {
      setFormError('Give the holding a name.');
      return;
    }

    const units = Number(form.units || 0);
    const costBasis = Number(form.cost_basis || 0);
    const currentValue = Number(form.current_value || 0);

    if ([units, costBasis, currentValue].some((value) => !Number.isFinite(value) || value < 0)) {
      setFormError('Units, cost basis and current value must be zero or a positive number.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        symbol: form.symbol.trim() || null,
        asset_type: form.asset_type,
        units,
        cost_basis: costBasis,
        current_value: currentValue,
        notes: form.notes.trim() || null,
      };

      if (editing) {
        await updateInvestment(editing.id, payload);
        toast.success('Holding updated');
      } else {
        await createInvestment(payload);
        toast.success('Holding added');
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
      await deleteInvestment(pendingDelete.id);
      toast.success('Holding removed');
      setPendingDelete(null);
      await load();
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  return (
    <>
      <PageMeta
        title="Investments · Personal Finance Monitor"
        description="Track holdings, cost basis and current value across stocks, funds, UITF, crypto and bonds."
      />
      <PageHeader
        eyebrow="Portfolio"
        title="Investments"
        description="Record what you hold and the value you last observed. Gain or loss is measured against your cost basis."
        actions={
          <Button onClick={openCreate}>
            <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
            Add holding
          </Button>
        }
      />

      {loading ? (
        <div className="flex min-h-[40vh] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-label="Loading" />
        </div>
      ) : holdings.length === 0 ? (
        <EmptyState
          icon={TrendingUp}
          title="No holdings yet"
          description="Add your first investment to start tracking portfolio value and gain or loss against cost."
          action={<Button onClick={openCreate}>Add your first holding</Button>}
        />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Current value
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="ed-figure text-2xl">{formatCurrency(totals.currentValue, currency)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Cost basis</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="ed-figure text-2xl">{formatCurrency(totals.costBasis, currency)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Total gain / loss
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p
                  className={cn(
                    'ed-figure text-2xl',
                    totals.gain > 0 && 'text-success',
                    totals.gain < 0 && 'text-destructive',
                  )}
                >
                  {formatSignedCurrency(totals.gain, currency)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {totals.gainPercent === null
                    ? 'No cost basis recorded'
                    : `${formatPercent(totals.gainPercent)} against cost`}
                </p>
              </CardContent>
            </Card>
          </div>

          {allocation.length > 0 ? (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Allocation</CardTitle>
                <p className="text-xs text-muted-foreground">Share of current value by asset type</p>
              </CardHeader>
              <CardContent className="space-y-3">
                {allocation.map((slice) => (
                  <div key={slice.type}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-sm font-medium">{slice.label}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {formatCurrency(slice.value, currency)} · {slice.share.toFixed(1)}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-accent"
                        style={{ width: `${Math.max(slice.share, 1)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}

          <Card className="min-w-0">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Holdings</CardTitle>
              <p className="text-xs text-muted-foreground">
                {holdings.length} {holdings.length === 1 ? 'position' : 'positions'}
              </p>
            </CardHeader>
            <CardContent className="min-w-0 px-0 pb-0">
              <div className="w-full max-w-full overflow-x-auto bg-card">
                <Table className="[&>div]:max-w-full">
                  <TableHeader>
                    <TableRow>
                      <TableHead className="whitespace-nowrap pl-6">Holding</TableHead>
                      <TableHead className="whitespace-nowrap">Type</TableHead>
                      <TableHead className="whitespace-nowrap text-right">Units</TableHead>
                      <TableHead className="whitespace-nowrap text-right">Cost basis</TableHead>
                      <TableHead className="whitespace-nowrap text-right">Current value</TableHead>
                      <TableHead className="whitespace-nowrap text-right">Gain / loss</TableHead>
                      <TableHead className="whitespace-nowrap pr-6 text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {holdings.map((holding) => {
                      const gain = Number(holding.current_value) * Number(holding.units) - Number(holding.cost_basis);
                      const gainPercent =
                        Number(holding.cost_basis) > 0
                          ? (gain / Number(holding.cost_basis)) * 100
                          : null;
                      return (
                        <TableRow key={holding.id}>
                          <TableCell className="whitespace-nowrap pl-6">
                            <span className="block font-medium">{holding.name}</span>
                            {holding.symbol ? (
                              <span className="ed-meta block">{holding.symbol}</span>
                            ) : null}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-muted-foreground">
                            {ASSET_TYPE_LABEL[holding.asset_type] ?? holding.asset_type}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-right tabular-nums">
                            {formatNumber(Number(holding.units), Number(holding.units) % 1 === 0 ? 0 : 4)}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-right tabular-nums">
                            {formatCurrency(Number(holding.cost_basis), currency)}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-right tabular-nums">
                            {formatCurrency(Number(holding.current_value), currency)}
                          </TableCell>
                          <TableCell
                            className={cn(
                              'whitespace-nowrap text-right tabular-nums',
                              gain > 0 && 'text-success',
                              gain < 0 && 'text-destructive',
                            )}
                          >
                            <span className="block">{formatSignedCurrency(gain, currency)}</span>
                            <span className="block text-xs opacity-80">
                              {gainPercent === null ? '—' : formatPercent(gainPercent)}
                            </span>
                          </TableCell>
                          <TableCell className="whitespace-nowrap pr-6 text-right">
                            <div className="flex justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => openEdit(holding)}
                                aria-label={`Edit ${holding.name}`}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setPendingDelete(holding)}
                                aria-label={`Delete ${holding.name}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90dvh] max-w-[calc(100%-2rem)] overflow-y-auto md:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit holding' : 'Add holding'}</DialogTitle>
            <DialogDescription>
              Enter the value you last observed. Nothing is fetched from a market feed.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="investment-name">Name</Label>
              <Input
                id="investment-name"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder="e.g. BPI Philippine Equity Fund"
                className="px-3"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="investment-symbol">Ticker or code</Label>
                <Input
                  id="investment-symbol"
                  value={form.symbol}
                  onChange={(event) => setForm({ ...form, symbol: event.target.value })}
                  placeholder="Optional"
                  className="px-3"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="investment-type">Asset type</Label>
                <Select
                  value={form.asset_type}
                  onValueChange={(value) => setForm({ ...form, asset_type: value as AssetType })}
                >
                  <SelectTrigger id="investment-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ASSET_TYPES.map((type) => (
                      <SelectItem key={type} value={type}>
                        {ASSET_TYPE_LABEL[type]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="investment-units">Units</Label>
                <Input
                  id="investment-units"
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  value={form.units}
                  onChange={(event) => setForm({ ...form, units: event.target.value })}
                  placeholder="0"
                  className="px-3"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="investment-cost">Cost basis</Label>
                <Input
                  id="investment-cost"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={form.cost_basis}
                  onChange={(event) => setForm({ ...form, cost_basis: event.target.value })}
                  placeholder="0.00"
                  className="px-3"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="investment-value">Current value</Label>
                <Input
                  id="investment-value"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={form.current_value}
                  onChange={(event) => setForm({ ...form, current_value: event.target.value })}
                  placeholder="0.00"
                  className="px-3"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="investment-notes">Notes</Label>
              <Textarea
                id="investment-notes"
                value={form.notes}
                onChange={(event) => setForm({ ...form, notes: event.target.value })}
                placeholder="Optional — broker, account number, remarks"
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
              {saving ? 'Saving...' : editing ? 'Save changes' : 'Add holding'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={pendingDelete !== null} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <AlertDialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this holding?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete
                ? `“${pendingDelete.name}” will be deleted from your portfolio. This cannot be undone.`
                : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Delete holding</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
