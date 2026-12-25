import { lastDayOfQuarter, monthsOfQuarter, quarterBefore } from "@elements/investor-reports/models";
import type { Quarter, ReportNumbers } from "@elements/investor-reports/models";
import * as metricsCash from "@elements/metrics-cash";
import * as metricsSaas from "@elements/metrics-saas";
import config from "#config";
import { cashByMonth } from "#app/shared/metrics/cash";

/*
 * The headline numbers of an investor report, put together from the two
 * packages that keep them: cash, burn and runway from the cash metrics,
 * and recurring revenue, customers and churn from the subscription
 * metrics. The investor reports package imports neither and asks the app
 * through its numbers hook.
 */

/** The day after a day. */
function dayAfter(day: string): string {
  return metricsCash.addDays(day, 1);
}

/**
 * The headline numbers of a quarter, as of its last day, or as of today
 * for the quarter that is running: the numbers hook of the investor reports.
 *
 * The burn is the average of the last three complete months on that day,
 * which for a finished quarter are the quarter's own three months, and the
 * runway is cash at that burn, in the words the cash metrics write for it.
 * The burn is null when no month is complete.
 * Growth compares recurring revenue with the end of the quarter before.
 * Churn is the average of the quarter's months that have ended, or of its
 * first month while that one is running.
 *
 * @server
 */
export function reportNumbers(quarter: Quarter): ReportNumbers {
  const today = metricsSaas.today();
  const lastDay = lastDayOfQuarter(quarter);
  const asOf = lastDay < today ? lastDay : today;
  const month = asOf.slice(0, 7);

  // Cash, burn and runway. A finished quarter is summed up on the day after
  // its last day, so its last month counts as a complete month.
  const cash = metricsCash.cashSummaryOf(cashByMonth(asOf), [], lastDay < today ? dayAfter(lastDay) : today);

  // Recurring revenue, customers and churn.
  const history = metricsSaas.loadHistory();
  const mrrCents = metricsSaas.mrrOf(history, asOf);
  const mrrBeforeCents = metricsSaas.mrrOf(history, lastDayOfQuarter(quarterBefore(quarter)));
  const quarterMonths = monthsOfQuarter(quarter).filter((each) => each <= month);
  const endedMonths = quarterMonths.filter((each) => metricsSaas.lastDayOf(each) <= asOf);
  const churnMonths = endedMonths.length > 0 ? endedMonths : quarterMonths.slice(0, 1);
  const churnRates = churnMonths.map((each) => metricsSaas.customerChurnRateOf(history, each, asOf));

  return {
    asOf,
    currency: config.billing.currency,
    cashCents: cash.cashCents,
    netBurnCents: cash.averageBurnCents,
    runway: metricsCash.runwayTextOf(cash.runway, config.billing.currency),
    mrrCents,
    mrrGrowthRate: mrrBeforeCents > 0 ? (mrrCents - mrrBeforeCents) / mrrBeforeCents : null,
    payingCustomers: metricsSaas.payingCustomersOf(history, asOf),
    customerChurnRate: churnRates.length > 0 ? churnRates.reduce((sum, rate) => sum + rate, 0) / churnRates.length : null,
  };
}
