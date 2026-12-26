import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CreditCard,
  Loader2,
  Pencil,
  Plus,
  Receipt,
  Trash2,
  Wallet,
} from 'lucide-react';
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
  createDebt,
  deleteDebt,
  deleteDebtPayment,
  listDebtPayments,
  listDebts,
  recordDebtPayment,
  updateDebt,
} from '@/services/api';
import type { Debt, DebtPayment, DebtStatus, DebtType } from '@/types/types';
import { DEBT_TYPE_LABEL, debtTotals, payoffProgress } from '@/lib/derive';
import {
  DEFAULT_CURRENCY,
  formatCurrency,
  formatDate,
  formatPercent,
  relativeDueLabel,
  todayISO,
} from '@/lib/format';
import { cn } from '@/lib/utils';

const DEBT_TYPES: DebtType[] = [
  'mortgage',
  'auto_loan',
  'personal_loan',
  'credit_card',
  'student_loan',
  'other',
];

interface DebtForm {
  creditor: string;
  debt_type: DebtType;
  initial_amount: string;
  current_balance: string;
  interest_rate: string;
  monthly_payment: string;
  next_due_date: string;
  status: DebtStatus;
  notes: string;
}

const EMPTY_FORM: DebtForm = {
  creditor: '',
  debt_type: 'personal_loan',
  initial_amount: '',
  current_balance: '',
  interest_rate: '',
  monthly_payment: '',
  next_due_date: '',
  status: 'active',
  notes: '',
};

interface PaymentForm {
  amount: string;
  paid_on: string;
  reference_no: string;
  note: string;
}

export default function DebtPage() {
  const { profile } = useAuth();
  const currency = profile?.currency ?? DEFAULT_CURRENCY;

  const [debts, setDebts] = useState<Debt[]>([]);
  const [payments, setPayments] = useState<DebtPayment[]>([]);
  const [loading, setLoading] = useState(true);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Debt | null>(null);
  const [form, setForm] = useState<DebtForm>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Debt | null>(null);

  const [payingDebt, setPayingDebt] = useState<Debt | null>(null);
  const [paymentForm, setPaymentForm] = useState<PaymentForm>({
    amount: '',
    paid_on: todayISO(),
    reference_no: '',
    note: '',
  });
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [savingPayment, setSavingPayment] = useState(false);
  const [pendingPaymentDelete, setPendingPaymentDelete] = useState<DebtPayment | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [debtRows, paymentRows] = await Promise.all([listDebts(), listDebtPayments()]);
      setDebts(debtRows);
      setPayments(paymentRows);
    } catch (error) {
      toast.error(`Could not load your debts: ${(error as Error).message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const totals = useMemo(() => debtTotals(debts), [debts]);

  const overdue = useMemo(
    () =>
      debts.filter(
        (debt) =>
          debt.status === 'active' &&
          debt.next_due_date !== null &&
          debt.next_due_date < todayISO(),
      ),
    [debts],
  );

  const debtNameById = useMemo(
    () => new Map(debts.map((debt) => [debt.id, debt.creditor])),
    [debts],
  );

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setDialogOpen(true);
  };

  const openEdit = (debt: Debt) => {
    setEditing(debt);
    setForm({
      creditor: debt.creditor,
      debt_type: debt.debt_type,
      initial_amount: String(debt.initial_amount),
      current_balance: String(debt.current_balance),
      interest_rate: String(debt.interest_rate),
      monthly_payment: String(debt.monthly_payment),
      next_due_date: debt.next_due_date ?? '',
      status: debt.status,
      notes: debt.notes ?? '',
    });
    setFormError(null);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    setFormError(null);

    if (!form.creditor.trim()) {
      setFormError('Enter the creditor or lender name.');
      return;
    }

    const initial = Number(form.initial_amount || 0);
    const balance = form.current_balance.trim() === '' ? initial : Number(form.current_balance);
    const rate = Number(form.interest_rate || 0);
    const monthly = Number(form.monthly_payment || 0);

    if (![initial, balance, rate, monthly].every((value) => Number.isFinite(value) && value >= 0)) {
      setFormError('Amounts and the interest rate must be zero or positive numbers.');
      return;
    }
    if (balance > initial) {
      setFormError('The outstanding balance cannot exceed the original amount.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        creditor: form.creditor.trim(),
        debt_type: form.debt_type,
        initial_amount: initial,
        current_balance: balance,
        interest_rate: rate,
        monthly_payment: monthly,
        next_due_date: form.next_due_date || null,
        status: form.status,
        notes: form.notes.trim() || null,
      };

      if (editing) {
        await updateDebt(editing.id, payload);
        toast.success('Debt updated');
      } else {
        await createDebt(payload);
        toast.success('Debt added');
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
      await deleteDebt(pendingDelete.id);
      toast.success('Debt removed');
      setPendingDelete(null);
      await load();
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const openPayment = (debt: Debt) => {
    setPayingDebt(debt);
    setPaymentForm({
      amount: String(debt.monthly_payment || debt.current_balance),
      paid_on: todayISO(),
      reference_no: '',
      note: '',
    });
    setPaymentError(null);
  };

  const handleRecordPayment = async () => {
    if (!payingDebt) return;
    setPaymentError(null);

    const amount = Number(paymentForm.amount || 0);
    if (!Number.isFinite(amount) || amount <= 0) {
      setPaymentError('Enter a payment amount greater than zero.');
      return;
    }
    if (!paymentForm.paid_on) {
      setPaymentError('Choose the date the payment was made.');
      return;
    }

    setSavingPayment(true);
    try {
      await recordDebtPayment({
        debtId: payingDebt.id,
        amount,
        paidOn: paymentForm.paid_on,
        referenceNo: paymentForm.reference_no.trim() || null,
        note: paymentForm.note.trim() || null,
      });
      toast.success('Payment recorded and the balance reduced');
      setPayingDebt(null);
      await load();
    } catch (error) {
      setPaymentError((error as Error).message);
    } finally {
      setSavingPayment(false);
    }
  };

  const handleDeletePayment = async () => {
    if (!pendingPaymentDelete) return;
    try {
      await deleteDebtPayment(pendingPaymentDelete.id);
      toast.success('Payment reversed and the balance restored');
      setPendingPaymentDelete(null);
      await load();
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  return (
    <>
      <PageMeta
        title="Debt monitoring · Personal Finance Monitor"
        description="Track outstanding balances, interest rates and monthly debt servicing."
      />
      <PageHeader
        eyebrow="Liabilities"
        title="Debt monitoring"
        description="Every borrowing you are still servicing. Recording a payment reduces the outstanding balance and marks the debt paid off when it reaches zero."
        actions={
          <Button onClick={openCreate}>
            <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
            Add debt
          </Button>
        }
      />

      {loading ? (
        <div className="flex min-h-[40vh] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-label="Loading" />
        </div>
      ) : debts.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="No debts recorded"
          description="Add a mortgage, loan or credit card to track what you still owe and what it costs each month."
          action={<Button onClick={openCreate}>Add your first debt</Button>}
        />
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Total outstanding
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="ed-figure text-2xl">{formatCurrency(totals.outstanding, currency)}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  across {totals.activeCount} active {totals.activeCount === 1 ? 'debt' : 'debts'}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Monthly servicing
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="ed-figure text-2xl">
                  {formatCurrency(totals.monthlyCommitment, currency)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">Scheduled payments per month</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Repaid to date
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="ed-figure text-2xl">{formatCurrency(totals.repaid, currency)}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  of {formatCurrency(totals.original, currency)} originally borrowed
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">Overdue</CardTitle>
              </CardHeader>
              <CardContent>
                <p
                  className={cn(
                    'ed-figure text-2xl',
                    overdue.length > 0 && 'text-destructive',
                  )}
                >
                  {overdue.length}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {overdue.length === 0 ? 'Nothing past due' : 'Payments past their due date'}
                </p>
              </CardContent>
            </Card>
          </div>

          <section>
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border pb-3">
              <h2 className="text-lg text-balance">Outstanding debts</h2>
              <p className="text-xs text-muted-foreground">Sorted by remaining balance</p>
            </div>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {debts.map((debt) => {
                const progress = payoffProgress(debt);
                const isOverdue =
                  debt.status === 'active' &&
                  debt.next_due_date !== null &&
                  debt.next_due_date < todayISO();
                return (
                  <Card key={debt.id} className="flex h-full flex-col">
                    <CardHeader className="pb-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <CardTitle className="truncate text-base">{debt.creditor}</CardTitle>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {DEBT_TYPE_LABEL[debt.debt_type] ?? debt.debt_type}
                            {Number(debt.interest_rate) > 0
                              ? ` · ${formatPercent(Number(debt.interest_rate))} p.a.`
                              : ''}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Badge
                            variant="outline"
                            className={cn(
                              'whitespace-nowrap',
                              debt.status === 'paid_off'
                                ? 'border-success/40 bg-success/10 text-success'
                                : isOverdue
                                  ? 'border-destructive/40 bg-destructive/10 text-destructive'
                                  : 'border-border bg-muted text-muted-foreground',
                            )}
                          >
                            {debt.status === 'paid_off' ? 'Paid off' : isOverdue ? 'Overdue' : 'Active'}
                          </Badge>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col">
                      <div className="flex items-end justify-between gap-3">
                        <div className="min-w-0">
                          <p className="ed-meta">Balance</p>
                          <p className="ed-figure mt-1 text-2xl">
                            {formatCurrency(Number(debt.current_balance), currency)}
                          </p>
                        </div>
                        <div className="min-w-0 text-right">
                          <p className="ed-meta">Monthly</p>
                          <p className="mt-1 text-sm font-medium">
                            {formatCurrency(Number(debt.monthly_payment), currency)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4">
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span>{progress.toFixed(0)}% repaid</span>
                          <span>{formatCurrency(Number(debt.initial_amount), currency)} original</span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                      </div>

                      <div className="mt-4 flex items-center gap-1.5 text-xs text-muted-foreground">
                        {isOverdue ? (
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-destructive" aria-hidden="true" />
                        ) : null}
                        <span className="truncate">
                          {debt.next_due_date
                            ? `Next due ${formatDate(debt.next_due_date)} · ${relativeDueLabel(debt.next_due_date)}`
                            : 'No due date set'}
                        </span>
                      </div>

                      <div className="mt-auto flex gap-2 pt-5">
                        <Button
                          variant="secondary"
                          size="sm"
                          className="flex-1"
                          onClick={() => openPayment(debt)}
                          disabled={debt.status === 'paid_off'}
                        >
                          <Receipt className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
                          Record payment
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEdit(debt)}
                          aria-label={`Edit ${debt.creditor}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setPendingDelete(debt)}
                          aria-label={`Delete ${debt.creditor}`}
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

          <Card className="min-w-0">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Payment history</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                Every debt payment you have recorded
              </p>
            </CardHeader>
            <CardContent className="min-w-0 px-0 pb-0">
              {payments.length === 0 ? (
                <p className="px-6 pb-6 text-sm text-muted-foreground">
                  No payments recorded yet. Use “Record payment” on a debt to add the first one.
                </p>
              ) : (
                <div className="w-full max-w-full overflow-x-auto bg-card">
                  <Table className="[&>div]:max-w-full">
                    <TableHeader>
                      <TableRow>
                        <TableHead className="whitespace-nowrap pl-6">Paid on</TableHead>
                        <TableHead className="whitespace-nowrap">Creditor</TableHead>
                        <TableHead className="whitespace-nowrap">Reference</TableHead>
                        <TableHead className="whitespace-nowrap text-right">Amount</TableHead>
                        <TableHead className="whitespace-nowrap pr-6 text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {payments.map((payment) => (
                        <TableRow key={payment.id}>
                          <TableCell className="whitespace-nowrap pl-6 font-medium">
                            {formatDate(payment.paid_on)}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-muted-foreground">
                            {debtNameById.get(payment.debt_id) ?? 'Removed debt'}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-muted-foreground">
                            {payment.reference_no || '—'}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-right tabular-nums">
                            {formatCurrency(Number(payment.amount), currency)}
                          </TableCell>
                          <TableCell className="whitespace-nowrap pr-6 text-right">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setPendingPaymentDelete(payment)}
                              aria-label={`Reverse payment from ${formatDate(payment.paid_on)}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Debt dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90dvh] max-w-[calc(100%-2rem)] overflow-y-auto md:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit debt' : 'Add debt'}</DialogTitle>
            <DialogDescription>
              Record what you borrowed and what is still outstanding. Payments reduce the balance
              automatically.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="debt-creditor">Creditor</Label>
              <Input
                id="debt-creditor"
                value={form.creditor}
                onChange={(event) => setForm({ ...form, creditor: event.target.value })}
                placeholder="e.g. BPI Housing Loan"
                className="px-3"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="debt-type">Debt type</Label>
                <Select
                  value={form.debt_type}
                  onValueChange={(value) => setForm({ ...form, debt_type: value as DebtType })}
                >
                  <SelectTrigger id="debt-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DEBT_TYPES.map((type) => (
                      <SelectItem key={type} value={type}>
                        {DEBT_TYPE_LABEL[type]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="debt-status">Status</Label>
                <Select
                  value={form.status}
                  onValueChange={(value) => setForm({ ...form, status: value as DebtStatus })}
                >
                  <SelectTrigger id="debt-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="paid_off">Paid off</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="debt-initial">Original amount</Label>
                <Input
                  id="debt-initial"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={form.initial_amount}
                  onChange={(event) => setForm({ ...form, initial_amount: event.target.value })}
                  placeholder="0.00"
                  className="px-3"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="debt-balance">Outstanding balance</Label>
                <Input
                  id="debt-balance"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={form.current_balance}
                  onChange={(event) => setForm({ ...form, current_balance: event.target.value })}
                  placeholder="Defaults to the original amount"
                  className="px-3"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="debt-rate">Interest rate %</Label>
                <Input
                  id="debt-rate"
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
              <div className="space-y-2">
                <Label htmlFor="debt-monthly">Monthly payment</Label>
                <Input
                  id="debt-monthly"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={form.monthly_payment}
                  onChange={(event) => setForm({ ...form, monthly_payment: event.target.value })}
                  placeholder="0.00"
                  className="px-3"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="debt-due">Next due date</Label>
                <Input
                  id="debt-due"
                  type="date"
                  value={form.next_due_date}
                  onChange={(event) => setForm({ ...form, next_due_date: event.target.value })}
                  className="px-3"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="debt-notes">Notes</Label>
              <Textarea
                id="debt-notes"
                value={form.notes}
                onChange={(event) => setForm({ ...form, notes: event.target.value })}
                placeholder="Optional — collateral, account number, remarks"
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
              {saving ? 'Saving...' : editing ? 'Save changes' : 'Add debt'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Payment dialog */}
      <Dialog open={payingDebt !== null} onOpenChange={(open) => !open && setPayingDebt(null)}>
        <DialogContent className="max-h-[90dvh] max-w-[calc(100%-2rem)] overflow-y-auto md:max-w-lg">
          <DialogHeader>
            <DialogTitle>Record debt payment</DialogTitle>
            <DialogDescription>
              {payingDebt
                ? `${payingDebt.creditor} · outstanding ${formatCurrency(Number(payingDebt.current_balance), currency)}. The balance is reduced by the amount you enter.`
                : ''}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="debt-pay-amount">Amount paid</Label>
                <Input
                  id="debt-pay-amount"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={paymentForm.amount}
                  onChange={(event) =>
                    setPaymentForm({ ...paymentForm, amount: event.target.value })
                  }
                  className="px-3"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="debt-pay-date">Paid on</Label>
                <Input
                  id="debt-pay-date"
                  type="date"
                  value={paymentForm.paid_on}
                  onChange={(event) =>
                    setPaymentForm({ ...paymentForm, paid_on: event.target.value })
                  }
                  className="px-3"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="debt-pay-ref">Reference number</Label>
              <Input
                id="debt-pay-ref"
                value={paymentForm.reference_no}
                onChange={(event) =>
                  setPaymentForm({ ...paymentForm, reference_no: event.target.value })
                }
                placeholder="Optional — receipt or transaction number"
                className="px-3"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="debt-pay-note">Note</Label>
              <Textarea
                id="debt-pay-note"
                value={paymentForm.note}
                onChange={(event) => setPaymentForm({ ...paymentForm, note: event.target.value })}
                placeholder="Optional"
                className="px-3"
                rows={2}
              />
            </div>

            {paymentError ? (
              <p role="alert" className="text-sm text-destructive">
                {paymentError}
              </p>
            ) : null}
          </div>

          <DialogFooter className="gap-2">
            <Button variant="secondary" onClick={() => setPayingDebt(null)} disabled={savingPayment}>
              Cancel
            </Button>
            <Button onClick={handleRecordPayment} disabled={savingPayment}>
              {savingPayment ? 'Recording...' : 'Record payment'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={pendingDelete !== null} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <AlertDialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this debt?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete
                ? `“${pendingDelete.creditor}” and its payment history will be deleted. This cannot be undone.`
                : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Delete debt</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={pendingPaymentDelete !== null}
        onOpenChange={(open) => !open && setPendingPaymentDelete(null)}
      >
        <AlertDialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Reverse this payment?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingPaymentDelete
                ? `The payment of ${formatCurrency(Number(pendingPaymentDelete.amount), currency)} on ${formatDate(pendingPaymentDelete.paid_on)} will be removed and the outstanding balance increased back.`
                : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeletePayment}>Reverse payment</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
