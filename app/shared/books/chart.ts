import { BankAccountKind } from "@elements/bank-feeds/models";
import { AccountKind } from "@elements/accounting-ledger/models";
import type { NewAccount } from "@elements/accounting-ledger/models";

/**
 * The account codes the app posts to from its hooks. Every other account is
 * chosen by a rule or by the person on the review page.
 */
export const CODES = {
  stripeBalance: "1050",
  stripeInTransit: "1090",
  transfers: "1095",
  payrollLiabilities: "2100",
  payrollClearing: "2150",
  salesTaxPayable: "2200",
  subscriptions: "4000",
  processingFees: "5100",
  wages: "6000",
  payrollTaxes: "6010",
  benefits: "6020",
} as const;

/**
 * The chart of accounts of a software company that sells subscriptions
 * through Stripe, banks at First Harbor Bank and runs payroll through ADP. The app adds it the first time it starts. Accounts are
 * renamed and added on the setup page afterwards.
 */
export const SOFTWARE_COMPANY_CHART: NewAccount[] = [
  { code: "1010", name: "First Harbor Checking 4418", kind: AccountKind.Asset },
  { code: "1020", name: "First Harbor Savings 7702", kind: AccountKind.Asset },
  { code: "1050", name: "Stripe Balance", kind: AccountKind.Asset },
  { code: "1090", name: "Stripe Payouts in Transit", kind: AccountKind.Asset },
  { code: "1095", name: "Transfers Between Accounts", kind: AccountKind.Asset },
  { code: "1100", name: "Accounts Receivable", kind: AccountKind.Asset },
  { code: "1200", name: "Prepaid Expenses", kind: AccountKind.Asset },
  { code: "1500", name: "Equipment", kind: AccountKind.Asset },
  { code: "2000", name: "Accounts Payable", kind: AccountKind.Liability },
  { code: "2010", name: "First Harbor Business Card 9036", kind: AccountKind.Liability },
  { code: "2100", name: "Payroll Liabilities", kind: AccountKind.Liability },
  { code: "2150", name: "Payroll Clearing", kind: AccountKind.Liability },
  { code: "2200", name: "Sales Tax Payable", kind: AccountKind.Liability },
  { code: "2300", name: "Deferred Revenue", kind: AccountKind.Liability },
  { code: "2500", name: "Convertible Notes and SAFEs", kind: AccountKind.Liability },
  { code: "3000", name: "Common Stock", kind: AccountKind.Equity },
  { code: "3100", name: "Preferred Stock", kind: AccountKind.Equity },
  { code: "3200", name: "Additional Paid-in Capital", kind: AccountKind.Equity },
  { code: "3900", name: "Retained Earnings", kind: AccountKind.Equity },
  { code: "3950", name: "Opening Balance Equity", kind: AccountKind.Equity },
  { code: "4000", name: "Subscription Revenue", kind: AccountKind.Income },
  { code: "4100", name: "Consulting Revenue", kind: AccountKind.Income },
  { code: "4900", name: "Interest Income", kind: AccountKind.Income },
  { code: "4950", name: "Other Income", kind: AccountKind.Income },
  { code: "5100", name: "Payment Processing Fees", kind: AccountKind.Cogs },
  { code: "5200", name: "Cloud Hosting", kind: AccountKind.Cogs },
  { code: "5300", name: "AI API Usage", kind: AccountKind.Cogs },
  { code: "6000", name: "Salaries and Wages", kind: AccountKind.Expense },
  { code: "6010", name: "Payroll Taxes", kind: AccountKind.Expense },
  { code: "6020", name: "Employee Benefits", kind: AccountKind.Expense },
  { code: "6030", name: "Payroll Service Fees", kind: AccountKind.Expense },
  { code: "6100", name: "Software Subscriptions", kind: AccountKind.Expense },
  { code: "6200", name: "Contractors", kind: AccountKind.Expense },
  { code: "6300", name: "Legal Fees", kind: AccountKind.Expense },
  { code: "6310", name: "Accounting Fees", kind: AccountKind.Expense },
  { code: "6400", name: "Advertising and Marketing", kind: AccountKind.Expense },
  { code: "6500", name: "Office Expenses", kind: AccountKind.Expense },
  { code: "6510", name: "Rent", kind: AccountKind.Expense },
  { code: "6600", name: "Travel", kind: AccountKind.Expense },
  { code: "6610", name: "Meals", kind: AccountKind.Expense },
  { code: "6700", name: "Insurance", kind: AccountKind.Expense },
  { code: "6800", name: "Bank Fees", kind: AccountKind.Expense },
  { code: "6900", name: "Taxes and Licenses", kind: AccountKind.Expense },
  { code: "6950", name: "Interest Expense", kind: AccountKind.Expense },
  { code: "6990", name: "Uncategorized Expense", kind: AccountKind.Expense },
];

/** A rule the setup page saves with the chart: a description and its account. */
export interface StarterRule {
  pattern: string;
  code: string;
}

/**
 * Rules for bank descriptions that are not income or a cost. A Stripe payout
 * arriving at the bank empties Stripe Payouts in Transit. A transfer between
 * two of the company's own accounts is imported once from each account, and
 * both sides post to Transfers Between Accounts, which then nets to zero.
 * The same holds for a card payment. A payroll provider's debit posts to
 * Payroll Clearing and waits for its pay run. Interest the bank pays is
 * income.
 */
export const STARTER_RULES: StarterRule[] = [
  { pattern: "STRIPE", code: CODES.stripeInTransit },
  { pattern: "ONLINE TRANSFER", code: CODES.transfers },
  { pattern: "RECURRING TRANSFER", code: CODES.transfers },
  { pattern: "AUTOMATIC PAYMENT - THANK YOU", code: CODES.transfers },
  { pattern: "ACH ADP", code: CODES.payrollClearing },
  { pattern: "ADP Tax", code: CODES.payrollClearing },
  { pattern: "GUSTO", code: CODES.payrollClearing },
  { pattern: "INTEREST PAYMENT", code: "4900" },
];

/** Whether a bank description is a payroll provider taking money for a pay run. */
export function isPayrollDebit(description: string): boolean {
  return /\b(ADP|GUSTO)\b/i.test(description);
}

/** A bank account the books start with, and the ledger account it posts to. */
export interface StarterBankAccount {
  name: string;
  institution: string;
  mask: string;
  kind: BankAccountKind;
  ledgerAccountCode: string;
}

/**
 * The company's bank accounts. Each one exists from the first start, so a
 * statement's CSV file can be dropped on its page at once. Linking the bank
 * through Plaid takes over the account with the same last four digits, and
 * its CSV rows and Plaid's transactions are then compared for duplicates.
 */
export const STARTER_BANK_ACCOUNTS: StarterBankAccount[] = [
  {
    name: "Business Checking",
    institution: "First Harbor Bank",
    mask: "4418",
    kind: BankAccountKind.Checking,
    ledgerAccountCode: "1010",
  },
  {
    name: "Business Savings",
    institution: "First Harbor Bank",
    mask: "7702",
    kind: BankAccountKind.Savings,
    ledgerAccountCode: "1020",
  },
  {
    name: "Business Card",
    institution: "First Harbor Bank",
    mask: "9036",
    kind: BankAccountKind.Card,
    ledgerAccountCode: "2010",
  },
];
