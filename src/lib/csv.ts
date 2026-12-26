import type {
  BankAccount,
  BankBalanceEntry,
  Debt,
  DebtPayment,
  InsurancePayment,
  InsurancePolicy,
} from '@/types/types';

type Cell = string | number | null | undefined;

function escapeCell(value: Cell): string {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(headers: string[], rows: Cell[][]): string {
  const lines = [headers.map(escapeCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCell).join(','));
  }
  return lines.join('\r\n');
}

export function downloadCsv(filename: string, content: string): void {
  // The BOM keeps Excel from mangling UTF-8 characters.
  const blob = new Blob([`\uFEFF${content}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface LedgerExportInput {
  accounts: BankAccount[];
  entries: BankBalanceEntry[];
  policies: InsurancePolicy[];
  payments: InsurancePayment[];
  debts: Debt[];
  debtPayments: DebtPayment[];
  currency: string;
}

const LEDGER_HEADERS = [
  'Record type',
  'Date',
  'Module',
  'Description',
  'Reference',
  'Amount',
  'Currency',
];

/**
 * One flat ledger: monthly bank balances plus every recorded cash transaction.
 * Balances are positive; transactions are signed, with outflows negative.
 */
export function buildLedgerCsv(input: LedgerExportInput): string {
  const accountName = new Map(input.accounts.map((account) => [account.id, account.account_name]));
  const policyName = new Map(input.policies.map((policy) => [policy.id, policy.policy_name]));
  const debtName = new Map(input.debts.map((debt) => [debt.id, debt.creditor]));

  const rows: Cell[][] = [];

  for (const entry of input.entries) {
    rows.push([
      'Monthly balance',
      entry.period,
      'Bank',
      accountName.get(entry.account_id) ?? 'Bank account',
      entry.note ?? '',
      Number(entry.balance).toFixed(2),
      input.currency,
    ]);
  }

  for (const payment of input.payments) {
    rows.push([
      'Transaction',
      payment.paid_on,
      'Insurance',
      `${policyName.get(payment.policy_id) ?? 'Insurance policy'} premium`,
      payment.reference_no ?? '',
      (-Number(payment.amount)).toFixed(2),
      input.currency,
    ]);
  }

  for (const payment of input.debtPayments) {
    rows.push([
      'Transaction',
      payment.paid_on,
      'Debt',
      `${debtName.get(payment.debt_id) ?? 'Debt'} payment`,
      payment.reference_no ?? '',
      (-Number(payment.amount)).toFixed(2),
      input.currency,
    ]);
  }

  rows.sort((a, b) => String(a[1]).localeCompare(String(b[1])));

  return toCsv(LEDGER_HEADERS, rows);
}

export function ledgerFilename(prefix = 'finance-ledger'): string {
  const now = new Date();
  const stamp = [
    now.getFullYear(),
    `${now.getMonth() + 1}`.padStart(2, '0'),
    `${now.getDate()}`.padStart(2, '0'),
  ].join('-');
  return `${prefix}-${stamp}.csv`;
}
