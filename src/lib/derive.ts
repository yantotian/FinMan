import type {
  BankBalanceEntry,
  Debt,
  InsurancePolicy,
  Investment,
  Property,
  TimeDeposit,
} from '@/types/types';
import { daysUntil, monthKey, shiftMonth } from '@/lib/format';

export interface InvestmentTotals {
  currentValue: number;
  costBasis: number;
  gain: number;
  gainPercent: number | null;
}

export function investmentTotals(investments: Investment[]): InvestmentTotals {
  const currentValue = investments.reduce(
    (sum, item) => sum + Number(item.current_value) * Number(item.units),
    0,
  );
  const costBasis = investments.reduce((sum, item) => sum + Number(item.cost_basis), 0);
  const gain = currentValue - costBasis;
  return {
    currentValue,
    costBasis,
    gain,
    gainPercent: costBasis > 0 ? (gain / costBasis) * 100 : null,
  };
}

/** The most recent balance entry for each account, regardless of period. */
export function latestEntryByAccount(entries: BankBalanceEntry[]): Map<string, BankBalanceEntry> {
  const latest = new Map<string, BankBalanceEntry>();
  for (const entry of entries) {
    const existing = latest.get(entry.account_id);
    if (!existing || entry.period > existing.period) {
      latest.set(entry.account_id, entry);
    }
  }
  return latest;
}

/** Net daily interest earned on a savings balance after 20% withholding tax, using a 365-day year. */
export function netDailyInterest(balance: number, annualRatePercent: number): number {
  return Math.max((balance * (annualRatePercent / 100) / 365) * 0.8, 0);
}

/** Total cash as of the end of each of the last `months` months. */
export function cashTrend(
  entries: BankBalanceEntry[],
  months = 6,
): { period: string; total: number }[] {
  const periods: string[] = [];
  let cursor = monthKey();
  for (let index = 0; index < months; index += 1) {
    periods.unshift(cursor);
    cursor = shiftMonth(cursor, -1);
  }

  return periods.map((period) => {
    const asOf = new Map<string, BankBalanceEntry>();
    for (const entry of entries) {
      if (entry.period > period) continue;
      const existing = asOf.get(entry.account_id);
      if (!existing || entry.period > existing.period) {
        asOf.set(entry.account_id, entry);
      }
    }
    let total = 0;
    asOf.forEach((entry) => {
      total += Number(entry.balance);
    });
    return { period, total };
  });
}

export interface NetWorthPoint {
  period: string;
  cash: number;
  investments: number;
  netWorth: number;
}

/**
 * Net worth as of the end of each of the last `months` months.
 * Cash is reconstructed from the monthly balance entries; investment holdings are
 * carried at their current valuation because only the latest value is stored.
 */
export function netWorthTrend(
  entries: BankBalanceEntry[],
  investmentValue: number,
  months = 6,
): NetWorthPoint[] {
  const points = cashTrend(entries, months);
  // Drop leading months that predate the first recorded balance so the series
  // does not open with a run of artificial zeros.
  const earliest = entries.reduce<string | null>(
    (min, entry) => (min === null || entry.period < min ? entry.period : min),
    null,
  );
  const visible = earliest ? points.filter((point) => point.period >= earliest) : points;

  return visible.map((point) => ({
    period: point.period,
    cash: point.total,
    investments: investmentValue,
    netWorth: point.total + investmentValue,
  }));
}

export type PolicyHealth = 'overdue' | 'due_soon' | 'upcoming' | 'inactive';

export function policyHealth(policy: InsurancePolicy): PolicyHealth {
  if (policy.status !== 'active') return 'inactive';
  const days = daysUntil(policy.next_due_date);
  if (days === null) return 'upcoming';
  if (days < 0) return 'overdue';
  if (days <= 30) return 'due_soon';
  return 'upcoming';
}

export const POLICY_HEALTH_LABEL: Record<PolicyHealth, string> = {
  overdue: 'Overdue',
  due_soon: 'Due soon',
  upcoming: 'Upcoming',
  inactive: 'Inactive',
};

export const ASSET_TYPE_LABEL: Record<string, string> = {
  stock: 'Stocks',
  mutual_fund: 'Mutual fund',
  uitf: 'UITF',
  crypto: 'Crypto',
  bond: 'Bonds',
  other: 'Other',
};

export const FREQUENCY_LABEL: Record<string, string> = {
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  semiannual: 'Semi-annual',
  annual: 'Annual',
};

export const FREQUENCY_MONTHS: Record<string, number> = {
  monthly: 1,
  quarterly: 3,
  semiannual: 6,
  annual: 12,
};

/* ------------------------------------------------------------------ */
/* Debts                                                               */
/* ------------------------------------------------------------------ */

export interface DebtTotals {
  outstanding: number;
  original: number;
  monthlyCommitment: number;
  repaid: number;
  activeCount: number;
}

export function debtTotals(debts: Debt[]): DebtTotals {
  const active = debts.filter((debt) => debt.status === 'active');
  const outstanding = active.reduce((sum, debt) => sum + Number(debt.current_balance), 0);
  const original = active.reduce((sum, debt) => sum + Number(debt.initial_amount), 0);
  const monthlyCommitment = active.reduce((sum, debt) => sum + Number(debt.monthly_payment), 0);
  return {
    outstanding,
    original,
    monthlyCommitment,
    repaid: Math.max(original - outstanding, 0),
    activeCount: active.length,
  };
}

/** Share of the original principal already repaid, 0–100. */
export function payoffProgress(debt: Debt): number {
  const initial = Number(debt.initial_amount);
  if (initial <= 0) return 0;
  const repaid = initial - Number(debt.current_balance);
  return Math.min(Math.max((repaid / initial) * 100, 0), 100);
}

export const DEBT_TYPE_LABEL: Record<string, string> = {
  mortgage: 'Mortgage',
  auto_loan: 'Auto loan',
  personal_loan: 'Personal loan',
  credit_card: 'Credit card',
  student_loan: 'Student loan',
  other: 'Other',
};

/* ------------------------------------------------------------------ */
/* Time deposits                                                       */
/* ------------------------------------------------------------------ */

function daysBetween(from: string, to: string): number {
  const start = new Date(`${from.slice(0, 10)}T00:00:00`).getTime();
  const end = new Date(`${to.slice(0, 10)}T00:00:00`).getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return 0;
  return Math.round((end - start) / 86_400_000);
}

/** Simple-interest payout at maturity, using actual days over a 365-day year. */
export function depositPayout(deposit: TimeDeposit): number {
  const principal = Number(deposit.principal);
  const rate = Number(deposit.interest_rate) / 100;
  const days = Math.max(daysBetween(deposit.placement_date, deposit.maturity_date), 0);
  return principal * (1 + (rate * days) / 365);
}

export interface DepositTotals {
  principal: number;
  expectedPayout: number;
  activeCount: number;
  nextMaturity: TimeDeposit | null;
}

export function depositTotals(deposits: TimeDeposit[]): DepositTotals {
  const active = deposits.filter((deposit) => deposit.status === 'active');
  const principal = active.reduce((sum, deposit) => sum + Number(deposit.principal), 0);
  const expectedPayout = active.reduce((sum, deposit) => sum + depositPayout(deposit), 0);
  const nextMaturity =
    active.slice().sort((a, b) => a.maturity_date.localeCompare(b.maturity_date))[0] ?? null;
  return { principal, expectedPayout, activeCount: active.length, nextMaturity };
}

export const DEPOSIT_STATUS_LABEL: Record<string, string> = {
  active: 'Active',
  matured: 'Matured',
  withdrawn: 'Withdrawn',
};

/* ------------------------------------------------------------------ */
/* Properties                                                          */
/* ------------------------------------------------------------------ */

export interface PropertyTotals {
  marketValue: number;
  acquisitionCost: number;
  appreciation: number;
  appreciationPercent: number | null;
  count: number;
}

export function propertyTotals(properties: Property[]): PropertyTotals {
  const marketValue = properties.reduce((sum, item) => sum + Number(item.current_value), 0);
  const acquisitionCost = properties.reduce((sum, item) => sum + Number(item.acquisition_cost), 0);
  const appreciation = marketValue - acquisitionCost;
  return {
    marketValue,
    acquisitionCost,
    appreciation,
    appreciationPercent: acquisitionCost > 0 ? (appreciation / acquisitionCost) * 100 : null,
    count: properties.length,
  };
}

export const PROPERTY_TYPE_LABEL: Record<string, string> = {
  residential: 'Residential',
  commercial: 'Commercial',
  land: 'Land',
  vehicle: 'Vehicle',
  other: 'Other',
};
