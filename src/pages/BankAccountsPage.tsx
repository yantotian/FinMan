import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Landmark,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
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
  createBankAccount,
  deleteBalanceEntry,
  deleteBankAccount,
  listBalanceEntries,
  listBankAccounts,
  updateBankAccount,
  upsertBalanceEntry,
} from '@/services/api';
import type { BankAccount, BankBalanceEntry } from '@/types/types';
import { cashTrend, netDailyInterest } from '@/lib/derive';
import {
  DEFAULT_CURRENCY,
  formatCurrency,
  formatMonth,
  formatMonthLong,
  formatSignedCurrency,
  monthKey,
  shiftMonth,
} from '@/lib/format';
import { cn } from '@/lib/utils';

const ACCOUNT_TYPES = ['savings', 'checking', 'time deposit', 'digital wallet', 'other'];

interface AccountForm {
  bank_name: string;
  account_name: string;
  account_type: string;
  interest_rate: string;
  notes: string;
}

const EMPTY_ACCOUNT_FORM: AccountForm = {
  bank_name: '',
  account_name: '',
  account_type: 'savings',
  interest_rate: '',
  notes: '',
};

export default function BankAccountsPage() {
  const { profile } = useAuth();
  const currency = profile?.currency ?? DEFAULT_CURRENCY;

  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [entries, setEntries] = useState<BankBalanceEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const [period, setPeriod] = useState(monthKey());
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [savingBalances, setSavingBalances] = useState(false);

  const [accountDialogOpen, setAccountDialogOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<BankAccount | null>(null);
  const [accountForm, setAccountForm] = useState<AccountForm>(EMPTY_ACCOUNT_FORM);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [savingAccount, setSavingAccount] = useState(false);
  const [pendingAccountDelete, setPendingAccountDelete] = useState<BankAccount | null>(null);

  const [historyFilter, setHistoryFilter] = useState('all');
  const [pendingEntryDelete, setPendingEntryDelete] = useState<BankBalanceEntry | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [accountRows, entryRows] = await Promise.all([listBankAccounts(), listBalanceEntries()]);
      setAccounts(accountRows);
      setEntries(entryRows);
    } catch (error) {
      toast.error(`Could not load your accounts: ${(error as Error).message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const entriesByAccount = useMemo(() => {
    const map = new Map<string, BankBalanceEntry[]>();
    for (const entry of entries) {
      const list = map.get(entry.account_id) ?? [];
      list.push(entry);
      map.set(entry.account_id, list);
    }
    map.forEach((list) => list.sort((a, b) => b.period.localeCompare(a.period)));
    return map;
  }, [entries]);

  const activeAccounts = useMemo(() => accounts.filter((account) => account.is_active), [accounts]);

  // Reset the entry draft whenever the selected month or the account list changes.
  useEffect(() => {
    const next: Record<string, string> = {};
    for (const account of activeAccounts) {
      const existing = entries.find(
        (entry) => entry.account_id === account.id && entry.period === period,
      );
      next[account.id] = existing ? String(existing.balance) : '';
    }
    setDraft(next);
  }, [period, activeAccounts, entries]);

  const totalCash = useMemo(() => {
    let sum = 0;
    for (const account of accounts) {
      const latest = entriesByAccount.get(account.id)?.[0];
      if (latest) sum += Number(latest.balance);
    }
    return sum;
  }, [accounts, entriesByAccount]);

  const trend = useMemo(() => cashTrend(entries, 6), [entries]);

  const recordedCount = useMemo(
    () => activeAccounts.filter((account) => draft[account.id]?.trim()).length,
    [activeAccounts, draft],
  );

  const handleSaveBalances = async () => {
    const rows = activeAccounts
      .map((account) => ({ account, raw: (draft[account.id] ?? '').trim() }))
      .filter((row) => row.raw !== '');

    if (rows.length === 0) {
      toast.error('Enter at least one balance before saving.');
      return;
    }

    const invalid = rows.find((row) => !Number.isFinite(Number(row.raw)) || Number(row.raw) < 0);
    if (invalid) {
      toast.error(`The balance for ${invalid.account.account_name} must be zero or a positive number.`);
      return;
    }

    setSavingBalances(true);
    try {
      await Promise.all(
        rows.map((row) =>
          upsertBalanceEntry({
            accountId: row.account.id,
            period,
            balance: Number(row.raw),
          }),
        ),
      );
      toast.success(`Balances saved for ${formatMonthLong(period)}`);
      await load();
      await recomputeNetDailyInterest();
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setSavingBalances(false);
    }
  };

  const recomputeNetDailyInterest = useCallback(async () => {
    for (const account of accounts) {
      const isSavings = account.account_type === 'savings';
      const rate = account.interest_rate == null ? null : Number(account.interest_rate);
      if (!isSavings || rate == null) {
        if (account.net_daily_interest != null && account.net_daily_interest !== 0) {
          await updateBankAccount(account.id, { net_daily_interest: 0 });
        }
        continue;
      }
      const latest = entriesByAccount.get(account.id)?.[0];
      if (!latest) {
        if (account.net_daily_interest != null && account.net_daily_interest !== 0) {
          await updateBankAccount(account.id, { net_daily_interest: 0 });
        }
        continue;
      }
      const netDaily = netDailyInterest(Number(latest.balance), rate);
      if (account.net_daily_interest == null || Math.abs(account.net_daily_interest - netDaily) > 0.005) {
        await updateBankAccount(account.id, { net_daily_interest: netDaily });
      }
    }
  }, [accounts, entriesByAccount]);

  const openCreateAccount = () => {
    setEditingAccount(null);
    setAccountForm(EMPTY_ACCOUNT_FORM);
    setAccountError(null);
    setAccountDialogOpen(true);
  };

  const openEditAccount = (account: BankAccount) => {
    setEditingAccount(account);
    setAccountForm({
      bank_name: account.bank_name,
      account_name: account.account_name,
      account_type: account.account_type,
      interest_rate: String(account.interest_rate ?? ''),
      notes: account.notes ?? '',
    });
    setAccountError(null);
    setAccountDialogOpen(true);
  };

  const handleSaveAccount = async () => {
    setAccountError(null);
    if (!accountForm.bank_name.trim() || !accountForm.account_name.trim()) {
      setAccountError('Both the bank name and the account label are required.');
      return;
    }

    const isSavings = accountForm.account_type === 'savings';
    const interestRateRaw = accountForm.interest_rate.trim();
    let interestRate: number | null = null;
    if (interestRateRaw !== '') {
      interestRate = Number(interestRateRaw);
      if (!Number.isFinite(interestRate) || interestRate < 0 || interestRate > 100) {
        setAccountError('Interest rate must be between 0 and 100 percent.');
        return;
      }
    }
    if (!isSavings) interestRate = null;

    setSavingAccount(true);
    try {
      const payload = {
        bank_name: accountForm.bank_name.trim(),
        account_name: accountForm.account_name.trim(),
        account_type: accountForm.account_type,
        interest_rate: interestRate,
        notes: accountForm.notes.trim() || null,
      };

      if (editingAccount) {
        await updateBankAccount(editingAccount.id, payload);
        toast.success('Account updated');
      } else {
        await createBankAccount(payload);
        toast.success('Account added');
      }

      setAccountDialogOpen(false);
      await load();
      await recomputeNetDailyInterest();
    } catch (error) {
      setAccountError((error as Error).message);
    } finally {
      setSavingAccount(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!pendingAccountDelete) return;
    try {
      await deleteBankAccount(pendingAccountDelete.id);
      toast.success('Account removed');
      setPendingAccountDelete(null);
      await load();
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const handleDeleteEntry = async () => {
    if (!pendingEntryDelete) return;
    try {
      await deleteBalanceEntry(pendingEntryDelete.id);
      toast.success('Balance entry removed');
      setPendingEntryDelete(null);
      await load();
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const accountNameById = useMemo(
    () => new Map(accounts.map((account) => [account.id, account])),
    [accounts],
  );

  const historyRows = useMemo(() => {
    const filtered =
      historyFilter === 'all'
        ? entries
        : entries.filter((entry) => entry.account_id === historyFilter);
    return filtered.slice(0, 60);
  }, [entries, historyFilter]);

  const chartData = trend.map((point) => ({
    label: formatMonth(point.period).replace(' ', ' ’').slice(0, 8),
    total: point.total,
  }));

  return (
    <>
      <PageMeta
        title="Bank Accounts · Personal Finance Monitor"
        description="Manually record the balance of each bank account every month and review the trend."
      />
      <PageHeader
        eyebrow="Cash"
        title="Bank accounts"
        description="These balances are entered by hand each month. Nothing is connected to a bank — this is your own record of what each account holds."
        actions={
          <Button onClick={openCreateAccount}>
            <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
            Add account
          </Button>
        }
      />

      {loading ? (
        <div className="flex min-h-[40vh] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-label="Loading" />
        </div>
      ) : accounts.length === 0 ? (
        <EmptyState
          icon={Landmark}
          title="No bank accounts yet"
          description="Add the accounts you want to monitor. You will then record a balance for each one every month."
          action={<Button onClick={openCreateAccount}>Add your first account</Button>}
        />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Total cash on hand
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="ed-figure text-2xl">{formatCurrency(totalCash, currency)}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Latest recorded balance per account
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Accounts</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="ed-figure text-2xl">{accounts.length}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {activeAccounts.length} active · {accounts.length - activeAccounts.length} archived
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {formatMonthLong(period)}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="ed-figure text-2xl">
                  {recordedCount}
                  <span className="text-base font-normal text-muted-foreground">
                    {' '}
                    / {activeAccounts.length}
                  </span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">Balances entered for this month</p>
              </CardContent>
            </Card>
          </div>

          {/* Monthly balance entry */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="min-w-0 flex-1">
                  <CardTitle className="text-base">Monthly balance entry</CardTitle>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Enter this month&apos;s balance for each account, then save once.
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setPeriod(shiftMonth(period, -1))}
                    aria-label="Previous month"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="min-w-[7.5rem] text-center text-sm font-medium">
                    {formatMonthLong(period)}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setPeriod(shiftMonth(period, 1))}
                    aria-label="Next month"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {activeAccounts.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  All accounts are archived. Reactivate one to record a balance.
                </p>
              ) : (
                <>
                  <div className="divide-y divide-border">
                    {activeAccounts.map((account) => {
                      const existing = entries.find(
                        (entry) => entry.account_id === account.id && entry.period === period,
                      );
                      const latest = entriesByAccount.get(account.id)?.[0];
                      return (
                        <div
                          key={account.id}
                          className="flex flex-col gap-2 py-3 first:pt-0 md:flex-row md:items-center md:gap-4"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">{account.account_name}</p>
                            <p className="truncate text-xs text-muted-foreground">
                              {account.bank_name} · {account.account_type}
                              {latest && !existing
                                ? ` · last recorded ${formatCurrency(Number(latest.balance), currency)}`
                                : ''}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            {existing ? (
                              <Badge variant="secondary" className="gap-1 whitespace-nowrap">
                                <Check className="h-3 w-3" aria-hidden="true" />
                                Recorded
                              </Badge>
                            ) : null}
                            <Input
                              type="number"
                              min="0"
                              step="0.01"
                              inputMode="decimal"
                              className="h-10 w-full px-3 text-right tabular-nums md:w-44"
                              placeholder="0.00"
                              aria-label={`${account.account_name} balance for ${formatMonthLong(period)}`}
                              value={draft[account.id] ?? ''}
                              onChange={(event) =>
                                setDraft({ ...draft, [account.id]: event.target.value })
                              }
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex flex-col gap-2 border-t border-border pt-4 md:flex-row md:items-center md:justify-between">
                    <p className="text-xs text-muted-foreground">
                      Saving again for the same month replaces that month&apos;s figure.
                    </p>
                    <Button onClick={handleSaveBalances} disabled={savingBalances} className="shrink-0">
                      {savingBalances ? 'Saving...' : `Save ${formatMonth(period)} balances`}
                    </Button>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Account cards */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {accounts.map((account) => {
              const list = entriesByAccount.get(account.id) ?? [];
              const latest = list[0];
              const previous = list[1];
              const delta =
                latest && previous ? Number(latest.balance) - Number(previous.balance) : null;

              return (
                <Card key={account.id} className="flex h-full flex-col">
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <CardTitle className="truncate text-base">{account.account_name}</CardTitle>
                        <p className="mt-1 truncate text-xs text-muted-foreground">
                          {account.bank_name} · {account.account_type}
                        </p>
                      </div>
                      <div className="flex shrink-0 gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditAccount(account)}
                          aria-label={`Edit ${account.account_name}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setPendingAccountDelete(account)}
                          aria-label={`Delete ${account.account_name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="flex flex-1 flex-col">
                    <p className="ed-figure text-2xl">
                      {latest ? formatCurrency(Number(latest.balance), currency) : '—'}
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                      {latest ? <span>as of {formatMonth(latest.period)}</span> : <span>No balance recorded</span>}
                      {delta !== null ? (
                        <span
                          className={cn(
                            'inline-flex items-center gap-0.5',
                            delta > 0 && 'text-success',
                            delta < 0 && 'text-destructive',
                          )}
                        >
                          {delta >= 0 ? (
                            <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
                          )}
                          {formatSignedCurrency(delta, currency)}
                        </span>
                      ) : null}
                    </p>
                    {account.account_type === 'savings' && account.interest_rate != null && latest ? (
                      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-success">
                        True daily earned:{' '}
                        {formatCurrency(
                          account.net_daily_interest != null
                            ? account.net_daily_interest
                            : netDailyInterest(Number(latest.balance), Number(account.interest_rate)),
                          currency,
                        )}
                      </p>
                    ) : null}
                    {!account.is_active ? (
                      <Badge variant="outline" className="mt-3 w-fit">
                        Archived
                      </Badge>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Trend */}
          <Card className="min-w-0">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Total cash trend</CardTitle>
              <p className="text-xs text-muted-foreground">Last six months across all accounts</p>
            </CardHeader>
            <CardContent className="min-w-0">
              <div className="w-full min-w-0 overflow-hidden">
                <ResponsiveContainer width="100%" height={240}>
                  <AreaChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                    <defs>
                      <linearGradient id="bankCashFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="hsl(var(--chart-2))" stopOpacity={0.3} />
                        <stop offset="100%" stopColor="hsl(var(--chart-2))" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="2 4" vertical={false} stroke="hsl(var(--border))" />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 12 }}
                      tickLine={false}
                      axisLine={false}
                      stroke="hsl(var(--muted-foreground))"
                    />
                    <YAxis
                      tick={{ fontSize: 12 }}
                      tickLine={false}
                      axisLine={false}
                      width={70}
                      stroke="hsl(var(--muted-foreground))"
                      tickFormatter={(value: number) => formatCurrency(value, currency, { compact: true })}
                    />
                    <Tooltip
                      contentStyle={{
                        background: 'hsl(var(--popover))',
                        border: '1px solid hsl(var(--border))',
                        borderRadius: 8,
                        fontSize: 12,
                        color: 'hsl(var(--popover-foreground))',
                      }}
                      formatter={(value: number) => [formatCurrency(value, currency), 'Total cash']}
                    />
                    <Area
                      type="monotone"
                      dataKey="total"
                      stroke="hsl(var(--chart-2))"
                      strokeWidth={2}
                      fill="url(#bankCashFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* History */}
          <Card className="min-w-0">
            <CardHeader className="pb-3">
              <div className="flex flex-row items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <CardTitle className="text-base">Balance history</CardTitle>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Every monthly figure you have recorded
                  </p>
                </div>
                <Select value={historyFilter} onValueChange={setHistoryFilter}>
                  <SelectTrigger className="h-9 w-40 shrink-0" aria-label="Filter by account">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All accounts</SelectItem>
                    {accounts.map((account) => (
                      <SelectItem key={account.id} value={account.id}>
                        {account.account_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent className="min-w-0 px-0 pb-0">
              {historyRows.length === 0 ? (
                <p className="px-6 pb-6 text-sm text-muted-foreground">
                  No balances recorded yet. Use the monthly entry panel above to add the first one.
                </p>
              ) : (
                <div className="w-full max-w-full overflow-x-auto bg-card">
                  <Table className="[&>div]:max-w-full">
                    <TableHeader>
                      <TableRow>
                        <TableHead className="whitespace-nowrap pl-6">Month</TableHead>
                        <TableHead className="whitespace-nowrap">Account</TableHead>
                        <TableHead className="whitespace-nowrap text-right">Balance</TableHead>
                        <TableHead className="whitespace-nowrap pr-6 text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {historyRows.map((entry) => {
                        const account = accountNameById.get(entry.account_id);
                        return (
                          <TableRow key={entry.id}>
                            <TableCell className="whitespace-nowrap pl-6 font-medium">
                              {formatMonth(entry.period)}
                            </TableCell>
                            <TableCell className="whitespace-nowrap text-muted-foreground">
                              {account ? `${account.account_name} · ${account.bank_name}` : 'Removed account'}
                            </TableCell>
                            <TableCell className="whitespace-nowrap text-right tabular-nums">
                              {formatCurrency(Number(entry.balance), currency)}
                            </TableCell>
                            <TableCell className="whitespace-nowrap pr-6 text-right">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setPendingEntryDelete(entry)}
                                aria-label={`Delete ${formatMonth(entry.period)} balance`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Account dialog */}
      <Dialog open={accountDialogOpen} onOpenChange={setAccountDialogOpen}>
        <DialogContent className="max-h-[90dvh] max-w-[calc(100%-2rem)] overflow-y-auto md:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingAccount ? 'Edit account' : 'Add bank account'}</DialogTitle>
            <DialogDescription>
              This is a label for your own records. No bank connection is created.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="account-bank">Bank</Label>
              <Input
                id="account-bank"
                value={accountForm.bank_name}
                onChange={(event) => setAccountForm({ ...accountForm, bank_name: event.target.value })}
                placeholder="e.g. BPI"
                className="px-3"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="account-label">Account label</Label>
              <Input
                id="account-label"
                value={accountForm.account_name}
                onChange={(event) =>
                  setAccountForm({ ...accountForm, account_name: event.target.value })
                }
                placeholder="e.g. Emergency fund"
                className="px-3"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="account-type">Account type</Label>
              <Select
                value={accountForm.account_type}
                onValueChange={(value) => setAccountForm({ ...accountForm, account_type: value })}
              >
                <SelectTrigger id="account-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ACCOUNT_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {type.charAt(0).toUpperCase() + type.slice(1)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {accountForm.account_type === 'savings' ? (
              <div className="space-y-2">
                <div className="space-y-1">
                  <Label htmlFor="account-interest-rate">Current Savings Interest</Label>
                  <Input
                    id="account-interest-rate"
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={accountForm.interest_rate}
                    onChange={(event) =>
                      setAccountForm({ ...accountForm, interest_rate: event.target.value })
                    }
                    placeholder="e.g. 4.50"
                    className="px-3"
                  />
                  <p className="text-xs text-muted-foreground">Annual interest rate (%)</p>
                </div>
              </div>
            ) : null}
            <div className="space-y-2">
              <Label htmlFor="account-notes">Notes</Label>
              <Textarea
                id="account-notes"
                value={accountForm.notes}
                onChange={(event) => setAccountForm({ ...accountForm, notes: event.target.value })}
                placeholder="Optional"
                className="px-3"
                rows={3}
              />
            </div>
            {editingAccount ? (
              <div className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-medium">Archived</p>
                  <p className="text-xs text-muted-foreground">
                    Archived accounts keep their history but are skipped in monthly entry.
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  className="shrink-0"
                  onClick={async () => {
                    try {
                      await updateBankAccount(editingAccount.id, {
                        is_active: !editingAccount.is_active,
                      });
                      setEditingAccount({ ...editingAccount, is_active: !editingAccount.is_active });
                      await load();
                      toast.success(editingAccount.is_active ? 'Account archived' : 'Account reactivated');
                    } catch (error) {
                      toast.error((error as Error).message);
                    }
                  }}
                >
                  {editingAccount.is_active ? 'Archive' : 'Reactivate'}
                </Button>
              </div>
            ) : null}
            {accountError ? (
              <p role="alert" className="text-sm text-destructive">
                {accountError}
              </p>
            ) : null}
          </div>

          <DialogFooter className="gap-2">
            <Button variant="secondary" onClick={() => setAccountDialogOpen(false)} disabled={savingAccount}>
              Cancel
            </Button>
            <Button onClick={handleSaveAccount} disabled={savingAccount}>
              {savingAccount ? 'Saving...' : editingAccount ? 'Save changes' : 'Add account'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={pendingAccountDelete !== null}
        onOpenChange={(open) => !open && setPendingAccountDelete(null)}
      >
        <AlertDialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this account?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingAccountDelete
                ? `“${pendingAccountDelete.account_name}” and all of its monthly balances will be deleted. Archive it instead if you want to keep the history.`
                : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteAccount}>Delete account</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={pendingEntryDelete !== null}
        onOpenChange={(open) => !open && setPendingEntryDelete(null)}
      >
        <AlertDialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this balance entry?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingEntryDelete
                ? `The ${formatMonth(pendingEntryDelete.period)} balance will be removed from your history.`
                : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteEntry}>Delete entry</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
