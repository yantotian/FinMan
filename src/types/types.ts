import type { Database, Tables, TablesInsert, TablesUpdate } from './database.types';

export type Profile = Tables<'profiles'>;
export type ProfileUpdate = TablesUpdate<'profiles'>;

export type Investment = Tables<'investments'>;
export type InvestmentInsert = TablesInsert<'investments'>;
export type InvestmentUpdate = TablesUpdate<'investments'>;

export type BankAccount = Tables<'bank_accounts'>;
export type BankAccountInsert = TablesInsert<'bank_accounts'>;
export type BankAccountUpdate = TablesUpdate<'bank_accounts'>;

export type BankBalanceEntry = Tables<'bank_balance_entries'>;
export type BankBalanceEntryInsert = TablesInsert<'bank_balance_entries'>;

export type InsurancePolicy = Tables<'insurance_policies'>;
export type InsurancePolicyInsert = TablesInsert<'insurance_policies'>;
export type InsurancePolicyUpdate = TablesUpdate<'insurance_policies'>;

export type InsurancePayment = Tables<'insurance_payments'>;

export type AssetType = Database['public']['Enums']['asset_type'];
export type PaymentFrequency = Database['public']['Enums']['payment_frequency'];
export type PolicyStatus = Database['public']['Enums']['policy_status'];

export type Debt = Tables<'debts'>;
export type DebtInsert = TablesInsert<'debts'>;
export type DebtUpdate = TablesUpdate<'debts'>;

export type DebtPayment = Tables<'debt_payments'>;

export type TimeDeposit = Tables<'time_deposits'>;
export type TimeDepositInsert = TablesInsert<'time_deposits'>;
export type TimeDepositUpdate = TablesUpdate<'time_deposits'>;

export type Property = Tables<'properties'>;
export type PropertyInsert = TablesInsert<'properties'>;
export type PropertyUpdate = TablesUpdate<'properties'>;

export type DebtType = Database['public']['Enums']['debt_type'];
export type DebtStatus = Database['public']['Enums']['debt_status'];
export type DepositStatus = Database['public']['Enums']['deposit_status'];
export type PropertyType = Database['public']['Enums']['property_type'];
