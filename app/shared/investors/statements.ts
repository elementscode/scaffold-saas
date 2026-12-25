import {
  firstDayOfQuarter,
  lastDayOfQuarter,
  quarterBefore,
  quarterName,
  quarterYearBefore,
} from "@elements/investor-reports/models";
import type {
  BalanceSheet,
  CashFlowStatement,
  FinancialStatements,
  IncomePeriod,
  Quarter,
  StatementLine,
} from "@elements/investor-reports/models";
import * as ledger from "@elements/accounting-ledger";
import * as metricsSaas from "@elements/metrics-saas";
import config from "#config";

/*
 * The financial statements of an investor report, from the ledger. Every
 * figure is the ledger's own: its income statement, its balance sheet and
 * its cash flow statement. This file only puts each one in the form the
 * investor reports package asks for through its statements hook, and
 * computes nothing from journal entries itself.
 */

/* A ledger statement's lines as the report's lines: the label and the cents. */
function linesOf(amounts: { label: string; cents: number }[]): StatementLine[] {
  return amounts.map((each) => ({ label: each.label, cents: each.cents }));
}

/** The last day a quarter's statements cover: its last day, or today while it is running. */
function lastCoveredDay(quarter: Quarter): string {
  const lastDay = lastDayOfQuarter(quarter);
  const today = metricsSaas.today();

  return lastDay < today ? lastDay : today;
}

/** The ledger's income statement of a quarter, up to the last day the quarter covers. */
function incomePeriodOf(quarter: Quarter): IncomePeriod {
  const from = firstDayOfQuarter(quarter);
  const to = lastCoveredDay(quarter);
  const income = ledger.incomeStatement({ from, to });

  return {
    label: quarterName(quarter),
    from,
    to,
    revenue: linesOf(income.revenue),
    totalRevenueCents: income.totalRevenueCents,
    costOfSales: linesOf(income.costOfSales),
    totalCostOfSalesCents: income.totalCostOfSalesCents,
    grossProfitCents: income.grossProfitCents,
    operatingExpenses: linesOf(income.operating),
    totalOperatingExpensesCents: income.totalOperatingCents,
    netIncomeCents: income.netIncomeCents,
  };
}

/**
 * The quarter a quarter is compared with: the same quarter a year
 * earlier when the books cover all of it, or else the quarter before when
 * the books cover all of that, or else none. firstEntryOn is the day of
 * the first journal entry.
 */
export function comparisonQuarter(quarter: Quarter, firstEntryOn: string | null): Quarter | null {
  if (firstEntryOn === null) {
    return null;
  }

  const yearBefore = quarterYearBefore(quarter);

  if (firstEntryOn <= firstDayOfQuarter(yearBefore)) {
    return yearBefore;
  }

  const before = quarterBefore(quarter);

  return firstEntryOn <= firstDayOfQuarter(before) ? before : null;
}

/* The ledger's balance sheet at the end of a day. */
function balanceSheetOn(asOf: string): BalanceSheet {
  const sheet = ledger.balanceSheet(asOf);

  // The ledger adds the net income since the books began as a line of
  // equity with no account, named "Retained earnings". The chart has an
  // account of that name too, which holds the losses from before the
  // books began. The line with no account is named for what it is, so the
  // report does not show two lines with one name.
  const equity = sheet.equity.map((each) => {
    return { label: each.code ? each.label : "Net income since the books began", cents: each.cents };
  });

  return {
    asOf,
    assets: linesOf(sheet.assets),
    totalAssetsCents: sheet.totalAssetsCents,
    liabilities: linesOf(sheet.liabilities),
    totalLiabilitiesCents: sheet.totalLiabilitiesCents,
    equity,
    totalEquityCents: sheet.totalEquityCents,
  };
}

/* The ledger's cash flow statement of a period, in its three sections. */
function cashFlowOf(from: string, to: string): CashFlowStatement {
  const cash = ledger.cashFlow({ from, to });

  return {
    from,
    to,
    openingCashCents: cash.openingCashCents,
    sections: [
      {
        label: "Operating activities",
        lines: [{ label: "Net income", cents: cash.netIncomeCents }, ...linesOf(cash.adjustments)],
        totalCents: cash.operatingCents,
      },
      {
        label: "Investing activities",
        lines: linesOf(cash.investing),
        totalCents: cash.investingCents,
      },
      {
        label: "Financing activities",
        lines: linesOf(cash.financing),
        totalCents: cash.financingCents,
      },
    ],
    netChangeCents: cash.netChangeCents,
    closingCashCents: cash.closingCashCents,
  };
}

/**
 * The financial statements of a quarter: the statements hook of the
 * investor reports. The income statement is compared with the same
 * quarter a year earlier, or the quarter before when the books do not go
 * back a year. The balance sheet is as of the quarter's last day, or
 * today while the quarter is running.
 *
 * @server
 */
export function reportStatements(quarter: Quarter): FinancialStatements {
  const from = firstDayOfQuarter(quarter);
  const to = lastCoveredDay(quarter);
  const compared = comparisonQuarter(quarter, ledger.period(ledger.journalEntries())?.from ?? null);

  return {
    currency: config.billing.currency,
    income: {
      current: incomePeriodOf(quarter),
      comparison: compared ? incomePeriodOf(compared) : null,
    },
    balanceSheet: balanceSheetOn(to),
    cashFlow: cashFlowOf(from, to),
  };
}
