import { test, assert, equal } from "@elements/app";
import {
  ANCHOR_MONTH,
  FIRST_DAY,
  LAST_DAY,
  RETRY_DAYS,
  addDays,
  addMonths,
  buildDemoPlan,
  createRandom,
  customerRevenueOn,
  monthEnd,
  monthlyResults,
  netRevenueRetention,
  payRunsBetween,
  priceCents,
  recurringRevenueOn,
  refundedCents,
  stripeFeeCents,
  stripeNetCents,
} from "./plan";
import type { DemoPlan, PlanBankAccount, PlanSubscription } from "./plan";
import { PayoutStatus, PriceInterval, SubscriptionStatus } from "@elements/billing/models";
import { ShareClassKind } from "@elements/investor-reports/models";
import { subscriptionSteps } from "./data";
import { DEMO_HOLDINGS, issuedForCents } from "./reports";

/*
 * The plan is dated in its fixed reference period, so the numbers below do
 * not change as the calendar does. It is built once, and no test changes it.
 */
const PLAN = buildDemoPlan();

/* The last day of the anchor month, which is how far the company's fast growth runs. */
const ANCHOR_END = monthEnd(ANCHOR_MONTH);

/* The last day of each month of the plan up to a day. */
function monthEnds(plan: DemoPlan, through: string): string[] {
  const ends: string[] = [];

  for (let month = plan.startDay; monthEnd(month) <= through; month = addMonths(month, 1)) {
    ends.push(monthEnd(month));
  }

  return ends;
}

function balanceOn(account: PlanBankAccount, day: string): number {
  const rows = account.rows.filter((row) => row.postedOn <= day);

  return rows.reduce((sum, row) => sum + row.amountCents, account.openingBalanceCents);
}

/* What checking and savings hold together at the end of a day. */
function cashOn(plan: DemoPlan, day: string): number {
  return balanceOn(plan.accounts.checking, day) + balanceOn(plan.accounts.savings, day);
}

/* How a subscription stood at the end of a day, or undefined before it began. */
function stateOn(subscription: PlanSubscription, day: string) {
  return subscription.states.findLast((state) => state.on <= day);
}

function countWithStatus(plan: DemoPlan, status: SubscriptionStatus, day: string): number {
  return plan.subscriptions.filter((subscription) => stateOn(subscription, day)?.status === status).length;
}

function sumMatching(account: PlanBankAccount, pattern: RegExp): number {
  const rows = account.rows.filter((row) => pattern.test(row.description));

  return rows.reduce((sum, row) => sum + row.amountCents, 0);
}

test("demo plan", () => {
  test("the generator gives the same numbers for the same seed", () => {
    const first = createRandom(7);
    const second = createRandom(7);
    const other = createRandom(8);
    const numbers = [first.next(), first.int(1, 100), first.next()];

    equal([second.next(), second.int(1, 100), second.next()], numbers);
    assert(other.next() !== numbers[0], "another seed gives other numbers");
    assert(numbers[0] >= 0 && numbers[0] < 1, "a number is from 0 up to 1");
  });

  test("the plan is the same each time it is built, and is dated in the reference period", () => {
    equal(buildDemoPlan(), PLAN);
    equal([PLAN.startDay, PLAN.anchorMonth, PLAN.lastDay], [FIRST_DAY, ANCHOR_MONTH, LAST_DAY]);
    equal([FIRST_DAY, ANCHOR_MONTH, LAST_DAY], ["2024-06-01", "2025-06-01", "2025-08-31"]);
  });

  test("a month is added by the calendar", () => {
    equal(addMonths("2026-01-31", 1), "2026-02-28");
    equal(addMonths("2026-11-15", 2), "2027-01-15");
    equal(addMonths("2026-12-01", -12), "2025-12-01");
    equal(addDays("2026-12-31", 1), "2027-01-01");
    equal(monthEnd("2024-02-10"), "2024-02-29");
  });

  test("Stripe's fee is 2.9 percent plus 30 cents, and a year costs ten months", () => {
    equal(stripeFeeCents(9900), 317);
    equal(stripeFeeCents(29900), 897);
    equal(priceCents("team", PriceInterval.Month), 29900);
    equal(priceCents("business", PriceInterval.Year), 799000);
  });

  test("recurring revenue grows from about $12,000 to about $150,000 and never falls", () => {
    const revenue = monthEnds(PLAN, LAST_DAY).map((day) => recurringRevenueOn(PLAN, day));
    const first = revenue[0];
    const anchor = recurringRevenueOn(PLAN, ANCHOR_END);

    assert(first >= 900000 && first <= 1400000, `recurring revenue after the first month: ${first}`);
    assert(anchor >= 14000000 && anchor <= 16000000, `recurring revenue at the end of the anchor month: ${anchor}`);

    for (let month = 1; month < revenue.length; month++) {
      assert(revenue[month] > revenue[month - 1], `recurring revenue fell in month ${month}`);
    }
  });

  test("growth is slow for four months, several times faster to the anchor month, and slower after it", () => {
    const revenue = monthEnds(PLAN, LAST_DAY).map((day) => recurringRevenueOn(PLAN, day));
    const growth = revenue.slice(1).map((cents, month) => cents / revenue[month]);

    // The fifth month's trials are the first of the fast months, so growth
    // is compared from the end of the first month to the end of the fourth.
    assert(growth.slice(0, 3).every((rate) => rate < 1.15), `slow months: ${growth.slice(0, 3)}`);
    assert(growth.slice(3, 12).every((rate) => rate > 1.15), `fast months: ${growth.slice(3, 12)}`);
    assert(growth.slice(12).every((rate) => rate < 1.2), `months after the anchor month: ${growth.slice(12)}`);
  });

  test("paying customers grow from about 40 to about 590", () => {
    const first = customerRevenueOn(PLAN, monthEnd(FIRST_DAY)).size;
    const anchor = customerRevenueOn(PLAN, ANCHOR_END).size;

    assert(first >= 35 && first <= 50, `paying customers after the first month: ${first}`);
    assert(anchor >= 500 && anchor <= 680, `paying customers at the end of the anchor month: ${anchor}`);
  });

  test("customers who stay pay more each month than the ones who leave take away", () => {
    const ends = monthEnds(PLAN, ANCHOR_END);
    let total = 0;

    for (let month = 1; month < ends.length; month++) {
      total += netRevenueRetention(PLAN, addDays(ends[month - 1], 1), ends[month]);
    }

    const average = total / (ends.length - 1);

    assert(average > 1.04 && average < 1.2, `average net revenue retention: ${average}`);
  });

  test("subscriptions are active, in a trial, past due or canceled", () => {
    const count = (status: SubscriptionStatus): number => countWithStatus(PLAN, status, LAST_DAY);
    const trialing = count(SubscriptionStatus.Trialing);
    const canceled = count(SubscriptionStatus.Canceled);
    const active = count(SubscriptionStatus.Active);

    equal(count(SubscriptionStatus.PastDue), RETRY_DAYS);
    assert(trialing >= 30, `trialing subscriptions: ${trialing}`);
    assert(canceled >= 300, `canceled subscriptions: ${canceled}`);
    equal(active + RETRY_DAYS + trialing + canceled, PLAN.subscriptions.length);
    assert(PLAN.refunds.length >= 3 && PLAN.refunds.length <= 20, `refunds: ${PLAN.refunds.length}`);
  });

  test("on every day from the anchor month on, one renewal for each retry day is past due", () => {
    for (let day = ANCHOR_MONTH; day <= LAST_DAY; day = addDays(day, 1)) {
      equal(countWithStatus(PLAN, SubscriptionStatus.PastDue, day), RETRY_DAYS);
    }

    equal(countWithStatus(PLAN, SubscriptionStatus.PastDue, addDays(ANCHOR_MONTH, -RETRY_DAYS - 1)), 0);
  });

  test("a subscription's states are in order and end as the subscription stands", () => {
    for (const subscription of PLAN.subscriptions) {
      const states = subscription.states;
      const last = states[states.length - 1];

      equal(states[0].on, subscription.startedOn);
      assert(states.every((state, index) => index === 0 || states[index - 1].on <= state.on), "states out of order");
      assert(last.on <= LAST_DAY, "a state after the last day");
      equal([last.status, last.quantity, last.endedOn], [subscription.status, subscription.quantity, subscription.endedOn]);
      equal(subscriptionSteps(subscription)[0].on, subscription.startedOn);
    }
  });

  test("the demo customer's subscription runs from before the first day to the last and never fails", () => {
    const demo = PLAN.subscriptions.find((subscription) => subscription.key === PLAN.demoSubscriptionKey);

    assert(demo !== undefined && demo.startedOn < FIRST_DAY, "the demo subscription began before the plan");
    equal(demo?.states.filter((state) => state.status === SubscriptionStatus.PastDue).length, 0);
    equal(demo?.states.filter((state) => state.status === SubscriptionStatus.Canceled).length, 0);
    equal([demo?.tier, demo?.interval, demo?.status], ["team", PriceInterval.Month, SubscriptionStatus.Active]);
  });

  test("a trial lasts 14 days, and a canceled subscription has the day it ended", () => {
    for (const subscription of PLAN.subscriptions) {
      if (subscription.trialEnd !== null) {
        equal(subscription.trialEnd, addDays(subscription.startedOn, 14));
      }

      equal(subscription.endedOn !== null, subscription.status === SubscriptionStatus.Canceled);

      if (subscription.endedOn !== null) {
        assert(subscription.canceledOn !== null && subscription.canceledOn <= subscription.endedOn);
        assert(subscription.endedOn <= LAST_DAY, "a subscription ended after the last day");
      }
    }
  });

  test("some customers changed plan, some have several seats and some pay by the year", () => {
    const changed = PLAN.subscriptions.filter((subscription) => subscription.trialEnd === null).length;
    const paying = PLAN.subscriptions.filter((subscription) => subscription.status === SubscriptionStatus.Active);
    const severalSeats = paying.filter((subscription) => subscription.quantity > 1).length;
    const yearly = paying.filter((subscription) => subscription.interval === PriceInterval.Year).length;

    assert(changed >= 20, `plan changes: ${changed}`);
    assert(severalSeats >= 10, `subscriptions with several seats: ${severalSeats}`);
    assert(yearly >= 50 && yearly <= 300, `subscriptions paid by the year: ${yearly}`);
  });

  test("every email is on the .test domain and no two customers share one", () => {
    assert(PLAN.customers.every((customer) => customer.email.endsWith(".test")), "an email is not .test");
    equal(new Set(PLAN.customers.map((customer) => customer.email)).size, PLAN.customers.length);
  });

  test("no row names another company's product", () => {
    const rows = Object.values(PLAN.accounts).flatMap((account) => account.rows);
    const texts = [...rows.map((row) => row.description), ...PLAN.payments.map((payment) => payment.description)];

    assert(texts.every((text) => !/elements|wells fargo|svb/i.test(text)), "a description names one");
    assert(PLAN.payments.every((payment) => payment.description.includes("SaaS")));
  });

  test("no payment is before the first day or after the last", () => {
    assert(PLAN.payments.every((payment) => payment.paidOn <= LAST_DAY), "a payment is after the last day");
    assert(PLAN.payments.every((payment) => payment.paidOn > PLAN.startDay), "a payment is before the start");
    assert(PLAN.payments.every((payment) => payment.feeCents === stripeFeeCents(payment.grossCents)));
  });

  test("the payouts add up to the payments less fees and refunds through the last payout", () => {
    const last = PLAN.payouts[PLAN.payouts.length - 1];
    const paidOut = PLAN.payouts.reduce((sum, payout) => sum + payout.amountCents, 0);
    const paid = stripeNetCents(PLAN.payments, [], last.throughDay);

    equal(paidOut, paid - refundedCents(PLAN.refunds, last.paidOn));
    assert(PLAN.payouts.every((payout) => payout.amountCents > 0), "a payout is not positive");
    assert(PLAN.payouts.every((payout) => payout.throughDay < payout.paidOn && payout.paidOn <= payout.arrivalOn));
  });

  test("the bank shows a deposit for each payout that arrived", () => {
    const arrived = PLAN.payouts.filter((payout) => payout.status === PayoutStatus.Paid);
    const arrivedCents = arrived.reduce((sum, payout) => sum + payout.amountCents, 0);

    equal(sumMatching(PLAN.accounts.checking, /STRIPE/), arrivedCents);
  });

  test("the opening balances and the equity balance", () => {
    const opening = PLAN.opening;
    const assets = opening.checkingCents + opening.savingsCents;
    const equity = opening.preferredStockCents + opening.commonStockCents - opening.accumulatedLossCents;

    equal(assets, opening.cardOwedCents + equity);
  });

  test("the cap table's shares were issued for what the books say the stock was sold for", () => {
    equal(issuedForCents(ShareClassKind.Common), PLAN.opening.commonStockCents);
    equal(issuedForCents(ShareClassKind.Preferred), PLAN.opening.preferredStockCents);
    equal(issuedForCents(ShareClassKind.OptionPool), 0);
    equal(DEMO_HOLDINGS.reduce((sum, holding) => sum + holding.shares, 0), 11000000);
    equal(DEMO_HOLDINGS.filter((holding) => holding.userEmail !== "").map((holding) => holding.holder), ["Fernhollow Capital"]);
  });

  test("three people are paid at the start and seven at the end, 24 times a year", () => {
    const payRuns = PLAN.payRuns;
    const last = payRuns[payRuns.length - 1];

    equal(payRunsBetween("2025-12-31", "2026-12-31").length, 24);
    equal(payRuns[0].lines.length, 3);
    equal(last.lines.length, 7);
    assert(last.totalCents > payRuns[0].totalCents * 2, "payroll did not grow with the team");
    assert(payRuns.every((payRun) => payRun.totalCents === payRun.grossCents + payRun.employerTaxesCents));
  });

  test("employer taxes are highest in January, when unemployment tax is due", () => {
    const december = PLAN.payRuns.find((payRun) => payRun.payDate === "2024-12-31");
    const january = PLAN.payRuns.find((payRun) => payRun.payDate === "2025-01-15");
    const february = PLAN.payRuns.find((payRun) => payRun.payDate === "2025-02-28");

    assert((january?.employerTaxesCents ?? 0) > (december?.employerTaxesCents ?? 0));
    assert((january?.employerTaxesCents ?? 0) > (february?.employerTaxesCents ?? 0));
  });

  test("the bank debits of ADP are the pay runs, and each names its pay date with a mark", () => {
    const total = PLAN.payRuns.reduce((sum, payRun) => sum + payRun.totalCents, 0);
    const debits = PLAN.accounts.checking.rows.filter((row) => row.description.includes("ACH ADP"));

    equal(sumMatching(PLAN.accounts.checking, /ACH ADP/), -total);
    equal(debits.length, PLAN.payRuns.length * 2);
    assert(debits.every((row) => row.description.includes(`{{yymmdd:${row.postedOn}}}`)), "a debit without its mark");
  });

  test("transfers between the company's own accounts add up to zero", () => {
    const pattern = /ONLINE TRANSFER|AUTOMATIC PAYMENT - THANK YOU/;
    const accounts = [PLAN.accounts.checking, PLAN.accounts.savings, PLAN.accounts.card];

    equal(accounts.reduce((sum, account) => sum + sumMatching(account, pattern), 0), 0);
  });

  test("the first five months lose money and the last months make money", () => {
    const profits = monthlyResults(PLAN).map((month) => month.profitCents);

    assert(profits.slice(0, 5).every((cents) => cents < -1500000 && cents > -4000000), `losses: ${profits.slice(0, 5)}`);
    assert(profits.slice(-6).every((cents) => cents > 0), `the last six months: ${profits.slice(-6)}`);
    assert(profits[12] > 4500000, `profit of the anchor month: ${profits[12]}`);
  });

  test("cash dips for half a year and then climbs past where it started", () => {
    const cash = monthEnds(PLAN, LAST_DAY).map((day) => cashOn(PLAN, day));
    const start = PLAN.opening.checkingCents + PLAN.opening.savingsCents;
    const lowest = Math.min(...cash);

    assert(lowest > 44000000 && lowest < 50000000, `the lowest cash: ${lowest}`);
    assert(cash[12] > start + 9000000, `cash at the end of the anchor month: ${cash[12]}`);

    for (let month = cash.length - 6; month < cash.length; month++) {
      assert(cash[month] > cash[month - 1], `cash fell in month ${month}`);
    }
  });

  test("checking never goes below zero", () => {
    let balance = PLAN.accounts.checking.openingBalanceCents;
    let lowest = balance;

    for (const row of PLAN.accounts.checking.rows) {
      balance += row.amountCents;
      lowest = Math.min(lowest, balance);
    }

    assert(lowest > 0, `the lowest checking balance: ${lowest}`);
  });

  test("there is a statement for each month a migration can need, and each ends on the bank's balance", () => {
    const ends = ["2025-03-31", "2025-04-30", "2025-05-31", "2025-06-30", "2025-07-31"];

    equal(PLAN.statements.map((statement) => statement.periodEnd), ends);

    for (const statement of PLAN.statements) {
      equal(statement.endingBalanceCents, balanceOn(PLAN.accounts.checking, statement.periodEnd));
    }
  });

  test("the review page gets the 13 rows no rule matches, in the plan's last days", () => {
    const rows = Object.values(PLAN.accounts).flatMap((account) => account.rows);
    const starter = ["STRIPE", "ONLINE TRANSFER", "AUTOMATIC PAYMENT - THANK YOU", "ACH ADP", "INTEREST PAYMENT"];
    const patterns = [...starter, ...PLAN.rules.map((rule) => rule.pattern)];
    const unmatched = rows.filter((row) => !patterns.some((pattern) => row.description.includes(pattern)));
    const lastStatement = PLAN.statements[PLAN.statements.length - 1].periodEnd;

    equal(PLAN.reviewKeys.length, 13);
    equal(unmatched.map((row) => row.key).toSorted(), PLAN.reviewKeys.toSorted());
    equal(new Set(rows.map((row) => row.key)).size, rows.length);
    assert(unmatched.every((row) => row.postedOn > lastStatement), "a review row is inside a reconciled statement");
    assert(PLAN.review.every((row) => row.daysAgo >= 1), "a review row dated today could be in the future");
  });
});
