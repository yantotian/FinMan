# Requirements Document

## 1. Application Overview

### 1.1 Application Name
Personal Finance Monitor

### 1.2 Application Description
A private, single-user personal finance monitoring web application designed for the owner to track net worth, investment portfolios, manual bank account balances, insurance remittances, time deposits, real estate properties, and outstanding debts, with data export capabilities.

## 2. User and Use Cases

### 2.1 Target User
Single owner/individual tracking personal assets, bank accounts, investments, properties, time deposits, insurance policies, and liabilities.

### 2.2 Core Use Cases
- Securely log in using pre-provisioned owner credentials.
- View an aggregated net worth overview (assets minus liabilities) and module summaries on the dashboard.
- Manage investment holdings and track cost basis, current market values, and gains/losses.
- Record and update monthly bank account balances manually and view balance history trends.
- Track time deposit accounts, principal amounts, interest rates, and maturity dates.
- Manage real estate and personal properties, tracking purchase costs and estimated market values.
- Track outstanding debt obligations, interest rates, monthly dues, and remaining balances.
- Track insurance policies, premium schedules, and remittance statuses.
- Export monthly balances and transaction records to a CSV file.

## 3. Page Structure and Functional Specifications

### 3.1 Information Architecture
```
Personal Finance Monitor
├── Login Page
├── Dashboard (Overview)
├── Investments Page
├── Bank Accounts Page
│   └── Monthly Balance Entry
├── Time Deposits Page
├── Property Management Page
├── Debt Monitoring Page
└── Insurance Remittances Page
```

### 3.2 Page Specifications

#### 3.2.1 Login Page
- **Access Control**: Form allowing authentication via username or email and password for the pre-seeded owner account.
- **Restrictions**: No registration, no sign-up links, and no social auth options.

#### 3.2.2 Dashboard (Overview)
- **Net Worth Summary**: Display aggregated net worth calculated as total assets (investments, bank cash, time deposits, properties) minus total debts.
- **Module Summary Cards**:
  - Investment summary: total portfolio value, total cost basis, and overall gain/loss.
  - Liquid cash summary: total balance across all bank accounts based on latest monthly entries.
  - Time deposits summary: total locked principal and upcoming maturities.
  - Property summary: total property market value and total acquisition cost.
  - Debt summary: total outstanding liability and upcoming monthly payment dues.
  - Insurance remittances summary: upcoming premiums due, pending payments, and overdue count.
- **Data Export**: Export button allowing the user to download monthly balances and recorded transactions/entries as a CSV file.
- **Recent Activity**: Log of recent balance updates, asset additions, debt payments, and recorded insurance remittances.

#### 3.2.3 Investments Page
- **Holding List**: Display investment records with details: asset name, asset type (e.g., Stocks, Mutual Funds, UITF, Crypto, Bonds), units/shares held, cost basis, current market value, and calculated total gain/loss (amount and percentage).
- **Holding Management**: Add, edit, and delete investment entries.
- **Portfolio Metrics**: Total portfolio cost, total current value, and overall profit/loss summary.

#### 3.2.4 Bank Accounts Page
- **Account Management**: Create, edit, and delete bank accounts (e.g., bank name, account nickname/type).
- **Monthly Balance Entry Workflow**: Interface allowing the user to select a month/year and input or update the balance for each active bank account.
- **Balance History and Trend**: Historical table of monthly balances per account and total cash trend across recorded months.
- **CSV Export**: Option to export historical monthly balances directly to CSV.

#### 3.2.5 Time Deposits Page
- **Deposit List**: View all active and matured time deposits with details: bank/institution name, deposit reference/nickname, principal amount, interest rate (annual %), placement date, maturity date, and expected payout at maturity.
- **Deposit Management**: Add, edit, delete, and mark time deposits as active or matured/withdrawn.
- **Time Deposit Summary**: Display total principal currently placed in active time deposits.

#### 3.2.6 Property Management Page
- **Property List**: View property assets with details: property name/label, property type (e.g., Residential, Commercial, Land, Vehicle, Other), purchase date, acquisition cost, estimated current market value, and notes.
- **Property Management**: Add, edit, and delete property records.
- **Property Valuation Metrics**: Total property acquisition cost, total current estimated value, and overall unrealized appreciation/depreciation.

#### 3.2.7 Debt Monitoring Page
- **Debt List**: View all liability items with details: creditor/lender name, debt type (e.g., Mortgage, Auto Loan, Personal Loan, Credit Card), initial amount, current outstanding balance, interest rate (%), monthly payment amount, and due date.
- **Debt Management**: Add, edit, and delete debt items, as well as record principal payments to update remaining balances.
- **Liability Metrics**: Total outstanding debt balance and total monthly debt servicing obligation.

#### 3.2.8 Insurance Remittances Page
- **Policy Management**: Create, edit, and delete insurance policy records, including policy name, provider, premium amount, due date, payment frequency (e.g., monthly, quarterly, annual), and current status (paid, pending, overdue).
- **Remittance Recording**: Mark premium dues as paid and record payment dates to maintain payment history per policy.
- **Payment Schedule**: View upcoming due dates sorted chronologically.

## 4. Business Rules and Core Logic

### 4.1 Asset, Debt, and Net Worth Calculation
- **Total Assets** = Total Investment Current Value + Total Latest Bank Account Balances + Total Active Time Deposit Principals + Total Property Current Values.
- **Total Liabilities** = Sum of Current Outstanding Balances across all active Debt records.
- **Total Net Worth** = Total Assets - Total Liabilities.
- **Investment Gain/Loss** = Current Value - Cost Basis.
- **Investment Gain/Loss (%)** = ((Current Value - Cost Basis) / Cost Basis) * 100.
- **Property Value Change** = Current Estimated Value - Acquisition Cost.

### 4.2 Data Storage and Monthly Records
- Bank account balance entries are tied to specific calendar months and years. Multiple submissions for the same month overwrite/update that month's record.
- Time deposits, properties, and debts maintain their current balance and status unless updated by the user.

### 4.3 Insurance Status Logic
- **Paid**: Payment recorded for the current billing cycle.
- **Pending**: Payment due date is upcoming within the current billing cycle and not yet paid.
- **Overdue**: Due date has passed without a recorded payment for the cycle.

### 4.4 CSV Export Structure
- The CSV export bundles monthly balances, asset records, debt entries, and recorded transaction/payment logs into formatted tabular data for spreadsheet compatibility.

## 5. Exceptions and Boundary Cases

| Scenario | Condition | Handling |
| :--- | :--- | :--- |
| Authentication Failure | Incorrect username/email or password entered | Display authentication error message; deny access to protected pages |
| Missing Monthly Entry | A bank account has no entry for the selected month | Fall back to the most recent historical balance for net worth calculation or mark as unrecorded for that month |
| Zero Cost Basis | Investment or property cost basis entered as 0 | Calculate monetary value change directly without calculating percentage, or display percentage as non-applicable |
| Negative Net Worth | Total liabilities exceed total assets | Accurately display net worth as a negative value on the dashboard without breaking calculations |
| Export with No Data | User triggers CSV export when no records exist | Generate a CSV file containing standard column headers with zero data rows |

## 6. Acceptance Criteria

1. The user can authenticate with pre-seeded owner credentials, with no public registration or sign-up links displayed.
2. The dashboard computes and displays the net worth dynamically using total assets (investments, bank accounts, time deposits, properties) minus total debts.
3. The user can create, update, and delete entries across Investments, Bank Accounts, Time Deposits, Property Management, and Debt Monitoring modules.
4. The user can enter and edit monthly bank account balances and review historical trends per account.
5. The user can create insurance policies, manage payment schedules, and record remittance statuses.
6. The user can click the export button to download a CSV file containing monthly balances and financial records.
7. All financial data persists accurately across sessions for the single authenticated owner.

## 7. Out of Scope for Current Release

- Third-party bank API integrations or automated account synchronization.
- Real-time market price feeds for stocks, crypto, or real estate valuation.
- Multi-user access and public user registration.
- Automated payment processing or gateway integrations.