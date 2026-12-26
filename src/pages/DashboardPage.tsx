import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Building2,
  CalendarClock,
  CreditCard,
  Download,
  Landmark,
  Loader2,
  PiggyBank,
  Plus,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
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
import { useAuth } from '@/contexts/AuthContext';
import {
  listBalanceEntries,
  listBankAccounts,
  listDebtPayments,
  listDebts,
  listDeposits,
  listInvestments,
  listPayments,
  listPolicies,
  listProperties,
} from '@/services/api';
import type {
  BankAccount,
  BankBalanceEntry,
  Debt,
  DebtPayment,
  InsurancePayment,
  InsurancePolicy,
  Investment,
  Property,
  TimeDeposit,
} from '@/types/types';
import {
  debtTotals,
  depositTotals,
  investmentTotals,
  latestEntryByAccount,
  netWorthTrend,
  policyHealth,
  propertyTotals,
} from '@/lib/derive';
import { buildLedgerCsv, downloadCsv, ledgerFilename } from '@/lib/csv';
import {
  DEFAULT_CURRENCY,
  formatCurrency,
  formatDate,
  formatMonth,
  formatPercent,
  formatSignedCurrency,
  monthKey,
  relativeDueLabel,
} from '@/lib/format';
import { cn } from '@/lib/utils';

interface ActivityItem {
  id: string;
  kind: 'balance' | 'investment' | 'payment';
  title: string;
  detail: string;
  amount: number | null;
  at: string;
}

function SectionHeading({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border pb-3">
      <h2 className="text-lg text-balance">{title}</h2>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

interface ModuleCardProps {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  value: ReactNode;
  supporting: ReactNode;
  to: string;
  cta: string;
}

function ModuleCard({ title, subtitle, icon: Icon, value, supporting, to, cta }: ModuleCardProps) {
  return (
    <Card className="flex h-full flex-col">
      <CardHeader className="pb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle className="text-sm font-medium text-foreground">{title}</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">{subtitle}</p>
          </div>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-muted text-foreground">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col">
        <div className="ed-figure text-3xl leading-none">{value}</div>
        <div className="mt-3 text-xs text-muted-foreground">{supporting}</div>
        <div className="mt-auto pt-5">
          <Button asChild variant="secondary" size="sm" className="w-full">
            <Link to={to}>
              {cta}
              <ArrowRight className="ml-2 h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const { profile } = useAuth();
  const currency = profile?.currency ?? DEFAULT_CURRENCY;

  const [investments, setInvestments] = useState<Investment[]>([]);
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [entries, setEntries] = useState<BankBalanceEntry[]>([]);
  const [policies, setPolicies] = useState<InsurancePolicy[]>([]);
  const [payments, setPayments] = useState<InsurancePayment[]>([]);
  const [debts, setDebts] = useState<Debt[]>([]);
  const [debtPayments, setDebtPayments] = useState<DebtPayment[]>([]);
  const [deposits, setDeposits] = useState<TimeDeposit[]>([]);
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [range, setRange] = useState<6 | 12>(6);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [
        investmentRows,
        accountRows,
        entryRows,
        policyRows,
        paymentRows,
        debtRows,
        debtPaymentRows,
        depositRows,
        propertyRows,
      ] = await Promise.all([
        listInvestments(),
        listBankAccounts(),
        listBalanceEntries(),
        listPolicies(),
        listPayments(50),
        listDebts(),
        listDebtPayments(),
        listDeposits(),
        listProperties(),
      ]);
      setInvestments(investmentRows);
      setAccounts(accountRows);
      setEntries(entryRows);
      setPolicies(policyRows);
      setPayments(paymentRows);
      setDebts(debtRows);
      setDebtPayments(debtPaymentRows);
      setDeposits(depositRows);
      setProperties(propertyRows);
    } catch (error) {
      toast.error(`Could not load your dashboard: ${(error as Error).message}`);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const totals = useMemo(() => investmentTotals(investments), [investments]);

  const latestByAccount = useMemo(() => latestEntryByAccount(entries), [entries]);

  const totalCash = useMemo(() => {
    let sum = 0;
    latestByAccount.forEach((entry) => {
      sum += Number(entry.balance);
    });
    return sum;
  }, [latestByAccount]);

  const trend = useMemo(
    () => netWorthTrend(entries, totals.currentValue, range),
    [entries, totals.currentValue, range],
  );

  const previousCash = trend.length > 1 ? trend[trend.length - 2].cash : 0;
  const cashDelta = totalCash - previousCash;

  const depositSummary = useMemo(() => depositTotals(deposits), [deposits]);
  const propertySummary = useMemo(() => propertyTotals(properties), [properties]);
  const debtSummary = useMemo(() => debtTotals(debts), [debts]);

  const totalAssets =
    totals.currentValue + totalCash + depositSummary.principal + propertySummary.marketValue;
  const totalLiabilities = debtSummary.outstanding;
  const netWorthTotal = totalAssets - totalLiabilities;

  const periodChange = trend.length > 1 ? trend[trend.length - 1].netWorth - trend[0].netWorth : 0;

  const insuranceSummary = useMemo(() => {
    const active = policies.filter((policy) => policy.status === 'active');
    const overdue = active.filter((policy) => policyHealth(policy) === 'overdue');
    const dueSoon = active.filter((policy) => policyHealth(policy) === 'due_soon');
    const nextDue = active
      .slice()
      .sort((a, b) => a.next_due_date.localeCompare(b.next_due_date))[0];
    return { active, overdue, dueSoon, nextDue };
  }, [policies]);

  const currentPeriod = monthKey();
  const accountsMissingThisMonth = useMemo(
    () =>
      accounts.filter(
        (account) =>
          account.is_active &&
          !entries.some((entry) => entry.account_id === account.id && entry.period === currentPeriod),
      ),
    [accounts, entries, currentPeriod],
  );

  const activity = useMemo<ActivityItem[]>(() => {
    const accountName = new Map(accounts.map((account) => [account.id, account.account_name]));
    const policyName = new Map(policies.map((policy) => [policy.id, policy.policy_name]));

    const items: ActivityItem[] = [
      ...entries.map((entry) => ({
        id: `balance-${entry.id}`,
        kind: 'balance' as const,
        title: `${accountName.get(entry.account_id) ?? 'Bank account'} balance recorded`,
        detail: formatMonth(entry.period),
        amount: Number(entry.balance),
        at: entry.updated_at,
      })),
      ...investments.map((investment) => ({
        id: `investment-${investment.id}`,
        kind: 'investment' as const,
        title: `${investment.name} valuation updated`,
        detail: formatCurrency(Number(investment.current_value), currency),
        amount: null,
        at: investment.updated_at,
      })),
      ...payments.map((payment) => ({
        id: `payment-${payment.id}`,
        kind: 'payment' as const,
        title: `${policyName.get(payment.policy_id) ?? 'Insurance policy'} premium remitted`,
        detail: formatDate(payment.paid_on),
        amount: Number(payment.amount),
        at: payment.created_at,
      })),
    ];

    return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8);
  }, [accounts, entries, investments, payments, policies, currency]);

  const chartData = trend.map((point) => {
    const [month, year] = formatMonth(point.period).split(' ');
    return {
      label: `${month} ${year.slice(2)}`,
      netWorth: point.netWorth,
      cash: point.cash,
    };
  });

  const handleExport = () => {
    const csv = buildLedgerCsv({
      accounts,
      entries,
      policies,
      payments,
      debts,
      debtPayments,
      currency,
    });
    downloadCsv(ledgerFilename(), csv);
    toast.success('Ledger exported as CSV');
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-label="Loading" />
      </div>
    );
  }

  const isEmpty =
    investments.length === 0 &&
    accounts.length === 0 &&
    policies.length === 0 &&
    debts.length === 0 &&
    deposits.length === 0 &&
    properties.length === 0;

  return (
    <>
      <PageMeta
        title="Dashboard · Personal Finance Monitor"
        description="Net worth, portfolio value, cash balances and insurance premiums at a glance."
      />
      <PageHeader
        eyebrow="Overview"
        title="Your net worth"
        description="Investments plus the latest balance you recorded for each bank account. Insurance premiums are tracked separately and are not counted as assets."
        actions={
          <>
            <Button variant="secondary" onClick={handleExport}>
              <Download className="mr-2 h-4 w-4" aria-hidden="true" />
              Export CSV
            </Button>
            <Button asChild>
              <Link to="/bank-accounts">
                <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
                Record balances
              </Link>
            </Button>
          </>
        }
      />

      {isEmpty ? (
        <EmptyState
          icon={Wallet}
          title="Your ledger is empty"
          description="Start by adding a bank account, an investment holding, or an insurance policy. Everything you enter stays private to this account."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild>
                <Link to="/bank-accounts">Add a bank account</Link>
              </Button>
              <Button asChild variant="secondary">
                <Link to="/investments">Add an investment</Link>
              </Button>
            </div>
          }
        />
      ) : (
        <div className="space-y-8">
          {/* Net worth hero */}
          <section className="relative overflow-hidden rounded-xl bg-primary px-6 py-8 text-primary-foreground md:px-10 md:py-12">
            <div className="ed-ledger-lines pointer-events-none absolute inset-0 z-0" aria-hidden="true" />
            <div className="relative z-10 flex flex-col gap-10 md:flex-row md:items-end md:justify-between">
              <div className="min-w-0">
                <p className="ed-meta text-primary-foreground/60">Total net worth</p>
                <p className="ed-figure mt-4 text-4xl leading-none md:text-6xl">
                  {formatCurrency(netWorthTotal, currency)}
                </p>
                <p className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-primary-foreground/70">
                  <span>As of {formatMonth(currentPeriod)}</span>
                  <span aria-hidden="true">·</span>
                  <span>Assets {formatCurrency(totalAssets, currency)}</span>
                  <span aria-hidden="true">·</span>
                  <span>Liabilities {formatCurrency(totalLiabilities, currency)}</span>
                </p>
              </div>

              <div className="grid shrink-0 grid-cols-2 gap-8 md:gap-12">
                <div>
                  <p className="ed-meta text-primary-foreground/60">Investments</p>
                  <p className="ed-figure mt-2 text-xl md:text-2xl">
                    {formatCurrency(totals.currentValue, currency)}
                  </p>
                  <p className="mt-1.5 flex items-center gap-1 text-xs text-primary-foreground/70">
                    {totals.gain >= 0 ? (
                      <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
                    )}
                    {formatSignedCurrency(totals.gain, currency)}
                    {totals.gainPercent !== null ? ` (${formatPercent(totals.gainPercent)})` : ''}
                  </p>
                </div>
                <div>
                  <p className="ed-meta text-primary-foreground/60">Cash</p>
                  <p className="ed-figure mt-2 text-xl md:text-2xl">
                    {formatCurrency(totalCash, currency)}
                  </p>
                  <p className="mt-1.5 flex items-center gap-1 text-xs text-primary-foreground/70">
                    {cashDelta >= 0 ? (
                      <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
                    )}
                    {formatSignedCurrency(cashDelta, currency)} vs last month
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Module summaries */}
          <section>
            <SectionHeading title="Modules" hint="Where your money sits right now" />
            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              <ModuleCard
                title="Investments"
                subtitle="Portfolio holdings"
                icon={TrendingUp}
                value={formatCurrency(totals.currentValue, currency)}
                supporting={<>Cost basis {formatCurrency(totals.costBasis, currency)}</>}
                to="/investments"
                cta="Open portfolio"
              />
              <ModuleCard
                title="Bank accounts"
                subtitle="Manually recorded balances"
                icon={Landmark}
                value={formatCurrency(totalCash, currency)}
                supporting={
                  accountsMissingThisMonth.length === 0
                    ? 'All accounts recorded this month'
                    : `${accountsMissingThisMonth.length} awaiting ${formatMonth(currentPeriod)} balance`
                }
                to="/bank-accounts"
                cta="Open ledger"
              />
              <ModuleCard
                title="Insurance"
                subtitle="Premiums and remittances"
                icon={ShieldCheck}
                value={
                  <>
                    {insuranceSummary.active.length}{' '}
                    <span className="text-base font-normal text-muted-foreground">
                      {insuranceSummary.active.length === 1 ? 'active policy' : 'active policies'}
                    </span>
                  </>
                }
                supporting={
                  insuranceSummary.overdue.length > 0
                    ? `${insuranceSummary.overdue.length} overdue · ${insuranceSummary.dueSoon.length} due soon`
                    : insuranceSummary.nextDue
                      ? `Next: ${insuranceSummary.nextDue.policy_name} — ${relativeDueLabel(insuranceSummary.nextDue.next_due_date)}`
                      : 'No premiums scheduled'
                }
                to="/insurance"
                cta="Open policies"
              />
              <ModuleCard
                title="Time deposits"
                subtitle="Fixed-term placements"
                icon={PiggyBank}
                value={formatCurrency(depositSummary.principal, currency)}
                supporting={
                  depositSummary.nextMaturity
                    ? `${depositSummary.activeCount} active · next matures ${formatDate(depositSummary.nextMaturity.maturity_date)}`
                    : 'No active placements'
                }
                to="/time-deposits"
                cta="Open deposits"
              />
              <ModuleCard
                title="Properties"
                subtitle="Real assets owned"
                icon={Building2}
                value={formatCurrency(propertySummary.marketValue, currency)}
                supporting={
                  propertySummary.count === 0
                    ? 'No properties recorded'
                    : `${propertySummary.count} tracked · ${formatSignedCurrency(propertySummary.appreciation, currency)} vs cost`
                }
                to="/properties"
                cta="Open properties"
              />
              <ModuleCard
                title="Debts"
                subtitle="Outstanding liabilities"
                icon={CreditCard}
                value={formatCurrency(debtSummary.outstanding, currency)}
                supporting={
                  debtSummary.activeCount === 0
                    ? 'No active debts'
                    : `${formatCurrency(debtSummary.monthlyCommitment, currency)} monthly · ${debtSummary.activeCount} active`
                }
                to="/debts"
                cta="Open debts"
              />
            </div>
          </section>

          {/* Trend + activity */}
          <section>
            <SectionHeading title="Trends" hint="How your position has moved over time" />
            <div className="grid grid-cols-1 gap-5 md:grid-cols-5">
              <Card className="min-w-0 md:col-span-3">
                <CardHeader className="pb-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <CardTitle className="text-base">Net worth trend</CardTitle>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Cash plus portfolio value, last {range} months
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1 rounded-md border border-border p-0.5">
                      <Button
                        variant={range === 6 ? 'default' : 'ghost'}
                        size="sm"
                        className="h-7 px-2.5 text-xs"
                        onClick={() => setRange(6)}
                      >
                        6M
                      </Button>
                      <Button
                        variant={range === 12 ? 'default' : 'ghost'}
                        size="sm"
                        className="h-7 px-2.5 text-xs"
                        onClick={() => setRange(12)}
                      >
                        12M
                      </Button>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="ed-figure text-2xl">
                      {formatCurrency(trend[trend.length - 1]?.netWorth ?? 0, currency)}
                    </span>
                    <span
                      className={cn(
                        'flex items-center gap-1 text-xs font-medium',
                        periodChange >= 0 ? 'text-success' : 'text-destructive',
                      )}
                    >
                      {periodChange >= 0 ? (
                        <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
                      )}
                      {formatSignedCurrency(periodChange, currency)} over {range} months
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="min-w-0">
                  <div className="w-full min-w-0 overflow-hidden">
                    <ResponsiveContainer width="100%" height={260}>
                      <ComposedChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                        <defs>
                          <linearGradient id="netWorthFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.28} />
                            <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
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
                          tickFormatter={(value: number) =>
                            formatCurrency(value, currency, { compact: true })
                          }
                        />
                        <Tooltip
                          contentStyle={{
                            background: 'hsl(var(--popover))',
                            border: '1px solid hsl(var(--border))',
                            borderRadius: 8,
                            fontSize: 12,
                            color: 'hsl(var(--popover-foreground))',
                          }}
                          formatter={(value: number, name: string) => [
                            formatCurrency(value, currency),
                            name,
                          ]}
                        />
                        <Legend
                          layout="horizontal"
                          wrapperStyle={{ paddingTop: 12, fontSize: 12 }}
                          iconType="circle"
                          iconSize={8}
                        />
                        <Area
                          type="monotone"
                          dataKey="netWorth"
                          name="Net worth"
                          stroke="hsl(var(--primary))"
                          strokeWidth={2}
                          fill="url(#netWorthFill)"
                          dot={{ r: 2.5, strokeWidth: 0, fill: 'hsl(var(--primary))' }}
                          activeDot={{ r: 4 }}
                        />
                        <Line
                          type="monotone"
                          dataKey="cash"
                          name="Cash"
                          stroke="hsl(var(--chart-2))"
                          strokeWidth={2}
                          strokeDasharray="4 3"
                          dot={false}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                  <p className="mt-3 text-xs text-muted-foreground text-pretty">
                    Cash is reconstructed from your monthly balance entries. Holdings are carried at
                    their current valuation, so the gap between the two lines is your portfolio.
                  </p>
                </CardContent>
              </Card>

              <Card className="min-w-0 md:col-span-2">
                <CardHeader className="pb-4">
                  <CardTitle className="text-base">Recent activity</CardTitle>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Latest entries across every module
                  </p>
                </CardHeader>
                <CardContent>
                  {activity.length === 0 ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                      Nothing recorded yet.
                    </p>
                  ) : (
                    <ul className="divide-y divide-border">
                      {activity.map((item) => (
                        <li key={item.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                          <span
                            className={cn(
                              'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full',
                              item.kind === 'balance' && 'bg-muted text-foreground',
                              item.kind === 'investment' && 'bg-accent/10 text-accent',
                              item.kind === 'payment' && 'bg-muted text-foreground',
                            )}
                          >
                            {item.kind === 'balance' ? (
                              <Landmark className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : item.kind === 'investment' ? (
                              <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                            ) : (
                              <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium">{item.title}</p>
                            <p className="truncate text-xs text-muted-foreground">{item.detail}</p>
                          </div>
                          {item.amount !== null ? (
                            <span className="ed-figure shrink-0 text-sm">
                              {formatCurrency(item.amount, currency)}
                            </span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
