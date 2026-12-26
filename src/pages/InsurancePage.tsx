import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  Receipt,
  ShieldCheck,
  Trash2,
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
  createPolicy,
  deletePayment,
  deletePolicy,
  listPayments,
  listPolicies,
  recordInsurancePayment,
  updatePolicy,
} from '@/services/api';
import type { InsurancePayment, InsurancePolicy, PaymentFrequency, PolicyStatus } from '@/types/types';
import {
  FREQUENCY_LABEL,
  FREQUENCY_MONTHS,
  POLICY_HEALTH_LABEL,
  policyHealth,
  type PolicyHealth,
} from '@/lib/derive';
import {
  DEFAULT_CURRENCY,
  formatCurrency,
  formatDate,
  relativeDueLabel,
  todayISO,
} from '@/lib/format';
import { cn } from '@/lib/utils';

const FREQUENCIES: PaymentFrequency[] = ['monthly', 'quarterly', 'semiannual', 'annual'];
const POLICY_STATUSES: PolicyStatus[] = ['active', 'lapsed', 'paid_up'];
const POLICY_TYPES = ['life', 'health', 'property', 'auto', 'travel', 'other'];

const HEALTH_STYLES: Record<PolicyHealth, string> = {
  overdue: 'border-destructive/40 bg-destructive/10 text-destructive',
  due_soon: 'border-warning/40 bg-warning/10 text-warning',
  upcoming: 'border-border bg-muted text-muted-foreground',
  inactive: 'border-border bg-transparent text-muted-foreground',
};

interface PolicyForm {
  policy_name: string;
  provider: string;
  policy_number: string;
  policy_type: string;
  premium_amount: string;
  frequency: PaymentFrequency;
  next_due_date: string;
  status: PolicyStatus;
  notes: string;
}

const EMPTY_POLICY_FORM: PolicyForm = {
  policy_name: '',
  provider: '',
  policy_number: '',
  policy_type: 'life',
  premium_amount: '',
  frequency: 'monthly',
  next_due_date: todayISO(),
  status: 'active',
  notes: '',
};

interface PaymentForm {
  amount: string;
  paid_on: string;
  reference_no: string;
  note: string;
}

export default function InsurancePage() {
  const { profile } = useAuth();
  const currency = profile?.currency ?? DEFAULT_CURRENCY;

  const [policies, setPolicies] = useState<InsurancePolicy[]>([]);
  const [payments, setPayments] = useState<InsurancePayment[]>([]);
  const [loading, setLoading] = useState(true);

  const [policyDialogOpen, setPolicyDialogOpen] = useState(false);
  const [editingPolicy, setEditingPolicy] = useState<InsurancePolicy | null>(null);
  const [policyForm, setPolicyForm] = useState<PolicyForm>(EMPTY_POLICY_FORM);
  const [policyError, setPolicyError] = useState<string | null>(null);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [pendingPolicyDelete, setPendingPolicyDelete] = useState<InsurancePolicy | null>(null);

  const [payingPolicy, setPayingPolicy] = useState<InsurancePolicy | null>(null);
  const [paymentForm, setPaymentForm] = useState<PaymentForm>({
    amount: '',
    paid_on: todayISO(),
    reference_no: '',
    note: '',
  });
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [savingPayment, setSavingPayment] = useState(false);
  const [pendingPaymentDelete, setPendingPaymentDelete] = useState<InsurancePayment | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [policyRows, paymentRows] = await Promise.all([listPolicies(), listPayments()]);
      setPolicies(policyRows);
      setPayments(paymentRows);
    } catch (error) {
      toast.error(`Could not load your policies: ${(error as Error).message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const summary = useMemo(() => {
    const active = policies.filter((policy) => policy.status === 'active');
    const overdue = active.filter((policy) => policyHealth(policy) === 'overdue');
    const dueSoon = active.filter((policy) => policyHealth(policy) === 'due_soon');
    const annualCommitment = active.reduce((sum, policy) => {
      const months = FREQUENCY_MONTHS[policy.frequency] ?? 12;
      return sum + Number(policy.premium_amount) * (12 / months);
    }, 0);
    const paidThisYear = payments
      .filter((payment) => payment.paid_on.slice(0, 4) === todayISO().slice(0, 4))
      .reduce((sum, payment) => sum + Number(payment.amount), 0);
    return { active, overdue, dueSoon, annualCommitment, paidThisYear };
  }, [policies, payments]);

  const policyNameById = useMemo(
    () => new Map(policies.map((policy) => [policy.id, policy.policy_name])),
    [policies],
  );

  const openCreatePolicy = () => {
    setEditingPolicy(null);
    setPolicyForm(EMPTY_POLICY_FORM);
    setPolicyError(null);
    setPolicyDialogOpen(true);
  };

  const openEditPolicy = (policy: InsurancePolicy) => {
    setEditingPolicy(policy);
    setPolicyForm({
      policy_name: policy.policy_name,
      provider: policy.provider,
      policy_number: policy.policy_number ?? '',
      policy_type: policy.policy_type,
      premium_amount: String(policy.premium_amount),
      frequency: policy.frequency,
      next_due_date: policy.next_due_date,
      status: policy.status,
      notes: policy.notes ?? '',
    });
    setPolicyError(null);
    setPolicyDialogOpen(true);
  };

  const handleSavePolicy = async () => {
    setPolicyError(null);

    if (!policyForm.policy_name.trim() || !policyForm.provider.trim()) {
      setPolicyError('Both the policy name and the provider are required.');
      return;
    }
    if (!policyForm.next_due_date) {
      setPolicyError('Choose the next due date.');
      return;
    }

    const premium = Number(policyForm.premium_amount || 0);
    if (!Number.isFinite(premium) || premium < 0) {
      setPolicyError('The premium must be zero or a positive number.');
      return;
    }

    setSavingPolicy(true);
    try {
      const payload = {
        policy_name: policyForm.policy_name.trim(),
        provider: policyForm.provider.trim(),
        policy_number: policyForm.policy_number.trim() || null,
        policy_type: policyForm.policy_type,
        premium_amount: premium,
        frequency: policyForm.frequency,
        next_due_date: policyForm.next_due_date,
        status: policyForm.status,
        notes: policyForm.notes.trim() || null,
      };

      if (editingPolicy) {
        await updatePolicy(editingPolicy.id, payload);
        toast.success('Policy updated');
      } else {
        await createPolicy(payload);
        toast.success('Policy added');
      }

      setPolicyDialogOpen(false);
      await load();
    } catch (error) {
      setPolicyError((error as Error).message);
    } finally {
      setSavingPolicy(false);
    }
  };

  const handleDeletePolicy = async () => {
    if (!pendingPolicyDelete) return;
    try {
      await deletePolicy(pendingPolicyDelete.id);
      toast.success('Policy removed');
      setPendingPolicyDelete(null);
      await load();
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const openPayment = (policy: InsurancePolicy) => {
    setPayingPolicy(policy);
    setPaymentForm({
      amount: String(policy.premium_amount),
      paid_on: todayISO(),
      reference_no: '',
      note: '',
    });
    setPaymentError(null);
  };

  const handleRecordPayment = async () => {
    if (!payingPolicy) return;
    setPaymentError(null);

    const amount = Number(paymentForm.amount || 0);
    if (!Number.isFinite(amount) || amount < 0) {
      setPaymentError('The amount must be zero or a positive number.');
      return;
    }
    if (!paymentForm.paid_on) {
      setPaymentError('Choose the date the premium was paid.');
      return;
    }

    setSavingPayment(true);
    try {
      await recordInsurancePayment({
        policyId: payingPolicy.id,
        amount,
        paidOn: paymentForm.paid_on,
        referenceNo: paymentForm.reference_no.trim() || null,
        note: paymentForm.note.trim() || null,
      });
      toast.success('Remittance recorded and the next due date rolled forward');
      setPayingPolicy(null);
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
      await deletePayment(pendingPaymentDelete.id);
      toast.success('Payment record removed');
      setPendingPaymentDelete(null);
      await load();
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  return (
    <>
      <PageMeta
        title="Insurance · Personal Finance Monitor"
        description="Track insurance policies, premium due dates and remittance history."
      />
      <PageHeader
        eyebrow="Protection"
        title="Insurance remittances"
        description="Keep every premium and its due date in one place. Recording a payment rolls the next due date forward by the policy's frequency."
        actions={
          <Button onClick={openCreatePolicy}>
            <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
            Add policy
          </Button>
        }
      />

      {loading ? (
        <div className="flex min-h-[40vh] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-label="Loading" />
        </div>
      ) : policies.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No policies yet"
          description="Add an insurance policy to track its premium, due date and remittance history."
          action={<Button onClick={openCreatePolicy}>Add your first policy</Button>}
        />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Active policies
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="ed-figure text-2xl">{summary.active.length}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  of {policies.length} total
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
                    summary.overdue.length > 0 && 'text-destructive',
                  )}
                >
                  {summary.overdue.length}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {summary.dueSoon.length} due within 30 days
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Annual commitment
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="ed-figure text-2xl">
                  {formatCurrency(summary.annualCommitment, currency)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">Premiums normalised to a year</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Paid this year
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="ed-figure text-2xl">{formatCurrency(summary.paidThisYear, currency)}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {payments.length} {payments.length === 1 ? 'remittance' : 'remittances'} on record
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Policies */}
          <div className="space-y-4">
            <h2 className="text-lg">Payment schedule</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {policies.map((policy) => {
                const health = policyHealth(policy);
                return (
                  <Card key={policy.id} className="flex h-full flex-col">
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <CardTitle className="truncate text-base">{policy.policy_name}</CardTitle>
                          <p className="mt-1 truncate text-xs text-muted-foreground">
                            {policy.provider}
                            {policy.policy_number ? ` · ${policy.policy_number}` : ''}
                          </p>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openEditPolicy(policy)}
                            aria-label={`Edit ${policy.policy_name}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setPendingPolicyDelete(policy)}
                            aria-label={`Delete ${policy.policy_name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="flex flex-1 flex-col">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          variant="outline"
                          className={cn('gap-1 whitespace-nowrap', HEALTH_STYLES[health])}
                        >
                          {health === 'overdue' ? (
                            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          ) : health === 'due_soon' ? (
                            <CalendarClock className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          )}
                          {POLICY_HEALTH_LABEL[health]}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {FREQUENCY_LABEL[policy.frequency]} · {policy.policy_type}
                        </span>
                      </div>

                      <div className="mt-4 flex items-end justify-between gap-3">
                        <div className="min-w-0">
                          <p className="ed-meta">Premium</p>
                          <p className="ed-figure mt-1 text-xl">
                            {formatCurrency(Number(policy.premium_amount), currency)}
                          </p>
                        </div>
                        <div className="min-w-0 text-right">
                          <p className="ed-meta">Next due</p>
                          <p className="mt-1 text-sm font-medium">{formatDate(policy.next_due_date)}</p>
                          <p className="text-xs text-muted-foreground">
                            {relativeDueLabel(policy.next_due_date)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-auto pt-4">
                        <Button
                          variant="secondary"
                          size="sm"
                          className="w-full"
                          onClick={() => openPayment(policy)}
                        >
                          <Receipt className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
                          Record remittance
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>

          {/* Payment history */}
          <Card className="min-w-0">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Remittance history</CardTitle>
              <p className="text-xs text-muted-foreground">Every premium payment you have recorded</p>
            </CardHeader>
            <CardContent className="min-w-0 px-0 pb-0">
              {payments.length === 0 ? (
                <p className="px-6 pb-6 text-sm text-muted-foreground">
                  No remittances recorded yet. Use “Record remittance” on a policy to add the first one.
                </p>
              ) : (
                <div className="w-full max-w-full overflow-x-auto bg-card">
                  <Table className="[&>div]:max-w-full">
                    <TableHeader>
                      <TableRow>
                        <TableHead className="whitespace-nowrap pl-6">Paid on</TableHead>
                        <TableHead className="whitespace-nowrap">Policy</TableHead>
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
                            {policyNameById.get(payment.policy_id) ?? 'Removed policy'}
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
                              aria-label={`Delete payment from ${formatDate(payment.paid_on)}`}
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

      {/* Policy dialog */}
      <Dialog open={policyDialogOpen} onOpenChange={setPolicyDialogOpen}>
        <DialogContent className="max-h-[90dvh] max-w-[calc(100%-2rem)] overflow-y-auto md:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingPolicy ? 'Edit policy' : 'Add insurance policy'}</DialogTitle>
            <DialogDescription>
              Set the premium and the next due date. Recording a payment moves the due date forward
              automatically.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="policy-name">Policy name</Label>
              <Input
                id="policy-name"
                value={policyForm.policy_name}
                onChange={(event) => setPolicyForm({ ...policyForm, policy_name: event.target.value })}
                placeholder="e.g. Family life plan"
                className="px-3"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="policy-provider">Provider</Label>
                <Input
                  id="policy-provider"
                  value={policyForm.provider}
                  onChange={(event) => setPolicyForm({ ...policyForm, provider: event.target.value })}
                  placeholder="e.g. Sun Life"
                  className="px-3"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="policy-number">Policy number</Label>
                <Input
                  id="policy-number"
                  value={policyForm.policy_number}
                  onChange={(event) =>
                    setPolicyForm({ ...policyForm, policy_number: event.target.value })
                  }
                  placeholder="Optional"
                  className="px-3"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="policy-type">Coverage type</Label>
                <Select
                  value={policyForm.policy_type}
                  onValueChange={(value) => setPolicyForm({ ...policyForm, policy_type: value })}
                >
                  <SelectTrigger id="policy-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {POLICY_TYPES.map((type) => (
                      <SelectItem key={type} value={type}>
                        {type.charAt(0).toUpperCase() + type.slice(1)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="policy-status">Status</Label>
                <Select
                  value={policyForm.status}
                  onValueChange={(value) =>
                    setPolicyForm({ ...policyForm, status: value as PolicyStatus })
                  }
                >
                  <SelectTrigger id="policy-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {POLICY_STATUSES.map((status) => (
                      <SelectItem key={status} value={status}>
                        {status === 'paid_up'
                          ? 'Paid up'
                          : status.charAt(0).toUpperCase() + status.slice(1)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="policy-premium">Premium</Label>
                <Input
                  id="policy-premium"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={policyForm.premium_amount}
                  onChange={(event) =>
                    setPolicyForm({ ...policyForm, premium_amount: event.target.value })
                  }
                  placeholder="0.00"
                  className="px-3"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="policy-frequency">Frequency</Label>
                <Select
                  value={policyForm.frequency}
                  onValueChange={(value) =>
                    setPolicyForm({ ...policyForm, frequency: value as PaymentFrequency })
                  }
                >
                  <SelectTrigger id="policy-frequency">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FREQUENCIES.map((frequency) => (
                      <SelectItem key={frequency} value={frequency}>
                        {FREQUENCY_LABEL[frequency]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="policy-due">Next due date</Label>
                <Input
                  id="policy-due"
                  type="date"
                  value={policyForm.next_due_date}
                  onChange={(event) =>
                    setPolicyForm({ ...policyForm, next_due_date: event.target.value })
                  }
                  className="px-3"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="policy-notes">Notes</Label>
              <Textarea
                id="policy-notes"
                value={policyForm.notes}
                onChange={(event) => setPolicyForm({ ...policyForm, notes: event.target.value })}
                placeholder="Optional — beneficiary, agent, remarks"
                className="px-3"
                rows={3}
              />
            </div>

            {policyError ? (
              <p role="alert" className="text-sm text-destructive">
                {policyError}
              </p>
            ) : null}
          </div>

          <DialogFooter className="gap-2">
            <Button variant="secondary" onClick={() => setPolicyDialogOpen(false)} disabled={savingPolicy}>
              Cancel
            </Button>
            <Button onClick={handleSavePolicy} disabled={savingPolicy}>
              {savingPolicy ? 'Saving...' : editingPolicy ? 'Save changes' : 'Add policy'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Record payment dialog */}
      <Dialog open={payingPolicy !== null} onOpenChange={(open) => !open && setPayingPolicy(null)}>
        <DialogContent className="max-h-[90dvh] max-w-[calc(100%-2rem)] overflow-y-auto md:max-w-lg">
          <DialogHeader>
            <DialogTitle>Record remittance</DialogTitle>
            <DialogDescription>
              {payingPolicy
                ? `${payingPolicy.policy_name} · ${FREQUENCY_LABEL[payingPolicy.frequency]} premium. The next due date will move forward automatically.`
                : ''}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="payment-amount">Amount paid</Label>
                <Input
                  id="payment-amount"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={paymentForm.amount}
                  onChange={(event) => setPaymentForm({ ...paymentForm, amount: event.target.value })}
                  className="px-3"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="payment-date">Paid on</Label>
                <Input
                  id="payment-date"
                  type="date"
                  value={paymentForm.paid_on}
                  onChange={(event) => setPaymentForm({ ...paymentForm, paid_on: event.target.value })}
                  className="px-3"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="payment-reference">Reference number</Label>
              <Input
                id="payment-reference"
                value={paymentForm.reference_no}
                onChange={(event) =>
                  setPaymentForm({ ...paymentForm, reference_no: event.target.value })
                }
                placeholder="Optional — receipt or transaction number"
                className="px-3"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="payment-note">Note</Label>
              <Textarea
                id="payment-note"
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
            <Button variant="secondary" onClick={() => setPayingPolicy(null)} disabled={savingPayment}>
              Cancel
            </Button>
            <Button onClick={handleRecordPayment} disabled={savingPayment}>
              {savingPayment ? 'Recording...' : 'Record payment'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={pendingPolicyDelete !== null}
        onOpenChange={(open) => !open && setPendingPolicyDelete(null)}
      >
        <AlertDialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this policy?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingPolicyDelete
                ? `“${pendingPolicyDelete.policy_name}” and its remittance history will be deleted. This cannot be undone.`
                : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeletePolicy}>Delete policy</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog
        open={pendingPaymentDelete !== null}
        onOpenChange={(open) => !open && setPendingPaymentDelete(null)}
      >
        <AlertDialogContent className="max-w-[calc(100%-2rem)] md:max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this remittance?</AlertDialogTitle>
            <AlertDialogDescription>
              {pendingPaymentDelete
                ? `The payment recorded on ${formatDate(pendingPaymentDelete.paid_on)} will be removed. The policy's next due date is not changed.`
                : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeletePayment}>Delete record</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
