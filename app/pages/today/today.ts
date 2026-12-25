import * as bankFeeds from "@elements/bank-feeds";
import * as ledger from "@elements/accounting-ledger";
import { localToday } from "@elements/accounting-ledger/models";
import * as metricsCash from "@elements/metrics-cash";
import type { CashSummary } from "@elements/metrics-cash/models";
import * as payroll from "@elements/payroll";
import * as metricsSaas from "@elements/metrics-saas";
import type { MrrMovements, Overview } from "@elements/metrics-saas/models";
import { equationOn } from "#app/shared/books/effects";
import type { EquationToday } from "#app/shared/books/effects";

/** One month of the cash and profit charts, in whole cents. */
export interface MonthFigures {
  /** "2026-12". */
  month: string;

  /** Money in checking and savings at the end of the month, less what is owed on cards. */
  cashCents: number;

  /** Revenue less every cost of the month. */
  profitCents: number;
}

/** One line of the list of things waiting for a person. */
export interface Waiting {
  count: number;
  text: string;
  href: string;
}

/** Everything the Today page shows. */
export interface TodayData {
  overview: Overview;
  mrrMonths: MrrMovements[];
  months: MonthFigures[];
  /** Cash, the net burn of last month and the runway, as the Runway page works them out. */
  cash: CashSummary;
  profitCents: number;
  profitLastMonthCents: number;
  waiting: Waiting[];

  /** Assets, liabilities and equity at the end of today, from the ledger. */
  equation: EquationToday;
}

function lastDayOf(month: string): string {
  const [year, number] = month.split("-").map(Number);

  return new Date(Date.UTC(year, number, 0)).toISOString().slice(0, 10);
}

/* The last `count` months ending with the month of `today`, oldest first. */
function monthsBack(today: string, count: number): string[] {
  const [year, number] = today.split("-").map(Number);
  const months: string[] = [];

  for (let back = count - 1; back >= 0; back -= 1) {
    months.push(new Date(Date.UTC(year, number - 1 - back, 1)).toISOString().slice(0, 7));
  }

  return months;
}

function plural(count: number, one: string, many: string): string {
  return count === 1 ? `1 ${one}` : `${count} ${many}`;
}

/**
 * The figures of the Today page, from the five places they are kept: the
 * subscription metrics, the cash metrics, the bank feed, the ledger and
 * payroll.
 *
 * @server
 */
export function todayData(): TodayData {
  // The machine's local day, which is the day the page prints under its
  // title. Every figure of the page is worked out as of this one day.
  const today = localToday();

  // Cash is the balance of the ledger's cash accounts, month by month, as the
  // cash metrics work it out for the Runway page.
  const cash = metricsCash.cashSummary(today);
  const cashAtEndOf = new Map(cash.months.map((each) => [each.month, each.endingCents]));

  const months = monthsBack(today, 12).map((month) => {
    const end = lastDayOf(month) > today ? today : lastDayOf(month);

    return {
      month,
      cashCents: cashAtEndOf.get(month) ?? 0,
      profitCents: ledger.incomeStatement({ from: `${month}-01`, to: end }).netIncomeCents,
    };
  });

  const current = months[months.length - 1];
  const previous = months[months.length - 2];

  const failed = metricsSaas.failedPayments(today);
  const review = ledger.listPendingImports().length;
  const unmatched = payroll.unmatched();
  const open = bankFeeds.listStatements().filter((each) => each.statement.reconciledAt === null).length;
  const waiting: Waiting[] = [];

  if (failed.subscriptions.length > 0) {
    waiting.push({
      count: failed.subscriptions.length,
      text: `${plural(failed.subscriptions.length, "payment has", "payments have")} failed`,
      href: "/b/billing/subscriptions",
    });
  }

  if (review > 0) {
    waiting.push({
      count: review,
      text: `${plural(review, "bank transaction needs", "bank transactions need")} an account`,
      href: "/b/books/review",
    });
  }

  if (unmatched.payRunsWithoutDebit.length > 0) {
    waiting.push({
      count: unmatched.payRunsWithoutDebit.length,
      text: `${plural(unmatched.payRunsWithoutDebit.length, "pay run is", "pay runs are")} waiting for a bank debit`,
      href: "/b/payroll",
    });
  }

  if (open > 0) {
    waiting.push({
      count: open,
      text: `${plural(open, "bank statement is", "bank statements are")} not reconciled`,
      href: "/b/bank/reconcile",
    });
  }

  return {
    overview: metricsSaas.overview(today),
    mrrMonths: metricsSaas.mrrByMonth(12, today),
    months,
    cash,
    profitCents: current.profitCents,
    profitLastMonthCents: previous.profitCents,
    waiting,
    equation: equationOn(today),
  };
}
