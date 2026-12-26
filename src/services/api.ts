import { supabase } from '@/db/supabase';
import type {
  BankAccount,
  BankAccountInsert,
  BankAccountUpdate,
  BankBalanceEntry,
  Debt,
  DebtInsert,
  DebtPayment,
  DebtUpdate,
  InsurancePayment,
  InsurancePolicy,
  InsurancePolicyInsert,
  InsurancePolicyUpdate,
  Investment,
  InvestmentInsert,
  InvestmentUpdate,
  Profile,
  ProfileUpdate,
  Property,
  PropertyInsert,
  PropertyUpdate,
  TimeDeposit,
  TimeDepositInsert,
  TimeDepositUpdate,
} from '@/types/types';

const PAGE_SIZE = 200;

function unwrap<T>(data: T[] | null, error: { message: string } | null): T[] {
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data : [];
}

/* ------------------------------------------------------------------ */
/* Profile                                                             */
/* ------------------------------------------------------------------ */

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, phone, role, display_name, currency, created_at')
    .eq('id', userId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data;
}

export async function updateProfile(userId: string, patch: ProfileUpdate): Promise<void> {
  const { error } = await supabase.from('profiles').update(patch).eq('id', userId);
  if (error) throw new Error(error.message);
}

export async function listProfiles(): Promise<Profile[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, phone, role, display_name, currency, created_at')
    .order('created_at', { ascending: true })
    .limit(PAGE_SIZE);
  return unwrap(data, error);
}

/* ------------------------------------------------------------------ */
/* Investments                                                         */
/* ------------------------------------------------------------------ */

const INVESTMENT_COLUMNS =
  'id, owner_id, name, symbol, asset_type, units, cost_basis, current_value, notes, created_at, updated_at';

export async function listInvestments(): Promise<Investment[]> {
  const { data, error } = await supabase
    .from('investments')
    .select(INVESTMENT_COLUMNS)
    .order('current_value', { ascending: false })
    .limit(PAGE_SIZE);
  return unwrap(data, error);
}

export async function createInvestment(payload: InvestmentInsert): Promise<void> {
  const { error } = await supabase.from('investments').insert(payload);
  if (error) throw new Error(error.message);
}

export async function updateInvestment(id: string, patch: InvestmentUpdate): Promise<void> {
  const { error } = await supabase.from('investments').update(patch).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteInvestment(id: string): Promise<void> {
  const { error } = await supabase.from('investments').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

/* ------------------------------------------------------------------ */
/* Bank accounts                                                       */
/* ------------------------------------------------------------------ */

const ACCOUNT_COLUMNS =
  'id, owner_id, bank_name, account_name, account_type, is_active, interest_rate, net_daily_interest, notes, created_at, updated_at';

export async function listBankAccounts(): Promise<BankAccount[]> {
  const { data, error } = await supabase
    .from('bank_accounts')
    .select(ACCOUNT_COLUMNS)
    .order('created_at', { ascending: true })
    .limit(PAGE_SIZE);
  return unwrap(data, error);
}

export async function createBankAccount(payload: BankAccountInsert): Promise<void> {
  const { error } = await supabase.from('bank_accounts').insert(payload);
  if (error) throw new Error(error.message);
}

export async function updateBankAccount(id: string, patch: BankAccountUpdate): Promise<void> {
  const { error } = await supabase.from('bank_accounts').update(patch).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteBankAccount(id: string): Promise<void> {
  const { error } = await supabase.from('bank_accounts').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

/* ------------------------------------------------------------------ */
/* Monthly balance entries                                             */
/* ------------------------------------------------------------------ */

const ENTRY_COLUMNS = 'id, owner_id, account_id, period, balance, note, created_at, updated_at';

export async function listBalanceEntries(limit = PAGE_SIZE): Promise<BankBalanceEntry[]> {
  const { data, error } = await supabase
    .from('bank_balance_entries')
    .select(ENTRY_COLUMNS)
    .order('period', { ascending: false })
    .limit(limit);
  return unwrap(data, error);
}

export async function upsertBalanceEntry(input: {
  accountId: string;
  period: string;
  balance: number;
  note?: string | null;
}): Promise<void> {
  const { error } = await supabase.from('bank_balance_entries').upsert(
    {
      account_id: input.accountId,
      period: input.period,
      balance: input.balance,
      note: input.note ?? null,
    },
    { onConflict: 'account_id,period' },
  );
  if (error) throw new Error(error.message);
}

export async function deleteBalanceEntry(id: string): Promise<void> {
  const { error } = await supabase.from('bank_balance_entries').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

/* ------------------------------------------------------------------ */
/* Insurance                                                           */
/* ------------------------------------------------------------------ */

const POLICY_COLUMNS =
  'id, owner_id, policy_name, provider, policy_number, policy_type, premium_amount, frequency, next_due_date, status, notes, created_at, updated_at';

export async function listPolicies(): Promise<InsurancePolicy[]> {
  const { data, error } = await supabase
    .from('insurance_policies')
    .select(POLICY_COLUMNS)
    .order('next_due_date', { ascending: true })
    .limit(PAGE_SIZE);
  return unwrap(data, error);
}

export async function createPolicy(payload: InsurancePolicyInsert): Promise<void> {
  const { error } = await supabase.from('insurance_policies').insert(payload);
  if (error) throw new Error(error.message);
}

export async function updatePolicy(id: string, patch: InsurancePolicyUpdate): Promise<void> {
  const { error } = await supabase.from('insurance_policies').update(patch).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deletePolicy(id: string): Promise<void> {
  const { error } = await supabase.from('insurance_policies').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

const PAYMENT_COLUMNS = 'id, owner_id, policy_id, amount, paid_on, reference_no, note, created_at';

export async function listPayments(limit = PAGE_SIZE): Promise<InsurancePayment[]> {
  const { data, error } = await supabase
    .from('insurance_payments')
    .select(PAYMENT_COLUMNS)
    .order('paid_on', { ascending: false })
    .limit(limit);
  return unwrap(data, error);
}

export async function recordInsurancePayment(input: {
  policyId: string;
  amount: number;
  paidOn: string;
  referenceNo?: string | null;
  note?: string | null;
}): Promise<void> {
  const { error } = await supabase.rpc('record_insurance_payment', {
    p_policy_id: input.policyId,
    p_amount: input.amount,
    p_paid_on: input.paidOn,
    p_reference_no: input.referenceNo ?? undefined,
    p_note: input.note ?? undefined,
  });
  if (error) throw new Error(error.message);
}

export async function deletePayment(id: string): Promise<void> {
  const { error } = await supabase.from('insurance_payments').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

/* ------------------------------------------------------------------ */
/* Debts                                                               */
/* ------------------------------------------------------------------ */

const DEBT_COLUMNS =
  'id, owner_id, creditor, debt_type, initial_amount, current_balance, interest_rate, monthly_payment, next_due_date, status, notes, created_at, updated_at';

export async function listDebts(): Promise<Debt[]> {
  const { data, error } = await supabase
    .from('debts')
    .select(DEBT_COLUMNS)
    .order('current_balance', { ascending: false })
    .limit(PAGE_SIZE);
  return unwrap(data, error);
}

export async function createDebt(payload: DebtInsert): Promise<void> {
  const { error } = await supabase.from('debts').insert(payload);
  if (error) throw new Error(error.message);
}

export async function updateDebt(id: string, patch: DebtUpdate): Promise<void> {
  const { error } = await supabase.from('debts').update(patch).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteDebt(id: string): Promise<void> {
  const { error } = await supabase.from('debts').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

const DEBT_PAYMENT_COLUMNS = 'id, owner_id, debt_id, amount, paid_on, reference_no, note, created_at';

export async function listDebtPayments(limit = PAGE_SIZE): Promise<DebtPayment[]> {
  const { data, error } = await supabase
    .from('debt_payments')
    .select(DEBT_PAYMENT_COLUMNS)
    .order('paid_on', { ascending: false })
    .limit(limit);
  return unwrap(data, error);
}

export async function recordDebtPayment(input: {
  debtId: string;
  amount: number;
  paidOn: string;
  referenceNo?: string | null;
  note?: string | null;
}): Promise<void> {
  const { error } = await supabase.rpc('record_debt_payment', {
    p_debt_id: input.debtId,
    p_amount: input.amount,
    p_paid_on: input.paidOn,
    p_reference_no: input.referenceNo ?? undefined,
    p_note: input.note ?? undefined,
  });
  if (error) throw new Error(error.message);
}

export async function deleteDebtPayment(id: string): Promise<void> {
  const { error } = await supabase.rpc('delete_debt_payment', { p_payment_id: id });
  if (error) throw new Error(error.message);
}

/* ------------------------------------------------------------------ */
/* Time deposits                                                       */
/* ------------------------------------------------------------------ */

const DEPOSIT_COLUMNS =
  'id, owner_id, institution, label, principal, interest_rate, placement_date, maturity_date, status, notes, created_at, updated_at';

export async function listDeposits(): Promise<TimeDeposit[]> {
  const { data, error } = await supabase
    .from('time_deposits')
    .select(DEPOSIT_COLUMNS)
    .order('maturity_date', { ascending: true })
    .limit(PAGE_SIZE);
  return unwrap(data, error);
}

export async function createDeposit(payload: TimeDepositInsert): Promise<void> {
  const { error } = await supabase.from('time_deposits').insert(payload);
  if (error) throw new Error(error.message);
}

export async function updateDeposit(id: string, patch: TimeDepositUpdate): Promise<void> {
  const { error } = await supabase.from('time_deposits').update(patch).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteDeposit(id: string): Promise<void> {
  const { error } = await supabase.from('time_deposits').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

/* ------------------------------------------------------------------ */
/* Properties                                                          */
/* ------------------------------------------------------------------ */

const PROPERTY_COLUMNS =
  'id, owner_id, name, property_type, location, purchase_date, acquisition_cost, current_value, notes, created_at, updated_at';

export async function listProperties(): Promise<Property[]> {
  const { data, error } = await supabase
    .from('properties')
    .select(PROPERTY_COLUMNS)
    .order('current_value', { ascending: false })
    .limit(PAGE_SIZE);
  return unwrap(data, error);
}

export async function createProperty(payload: PropertyInsert): Promise<void> {
  const { error } = await supabase.from('properties').insert(payload);
  if (error) throw new Error(error.message);
}

export async function updateProperty(id: string, patch: PropertyUpdate): Promise<void> {
  const { error } = await supabase.from('properties').update(patch).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function deleteProperty(id: string): Promise<void> {
  const { error } = await supabase.from('properties').delete().eq('id', id);
  if (error) throw new Error(error.message);
}
