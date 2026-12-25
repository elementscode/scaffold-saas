import { db } from "@elements/app";
import * as bankFeeds from "@elements/bank-feeds";
import * as billing from "@elements/billing";
import * as auth from "@elements/auth";
import * as ledger from "@elements/accounting-ledger";
import * as payroll from "@elements/payroll";
import { WithdrawalKind } from "@elements/payroll/models";
import { TEST_VENDOR } from "@elements/billing/models";
import type { SubscriptionStatus } from "@elements/billing/models";
import { PRICES, PRODUCTS, TRIAL_DAYS, priceKey } from "./plan";
import type {
  Day,
  DemoPlan,
  PlanAccountName,
  PlanPayRun,
  PlanSubscription,
  PlanTier,
} from "./plan";
import { writeDemoCapTable, writeDemoReports } from "./reports";
import { DEMO_CUSTOMER_EMAIL } from "./users";

/*
 * Writes the demo's history, the fictional company SaaS over the plan's
 * reference period, to the database. app/demo/plan.ts decides every row. This file writes the
 * rows through the packages' own server functions, so every hook in
 * setup/packages.ts runs and the ledger is posted the way live data posts
 * it: a payment through onPaid, a bank row through the import rules, a pay
 * run through onPayRun. app/demo/generate.ts calls it once and saves the
 * rows as a migration.
 */

/* The person the reconciled statements say reconciled them: the demo's finance user. */
const RECONCILED_BY_EMAIL = "theo@saas.test";

/* The vendor of every demo pay run. */
const PAYROLL_VENDOR = "adp";

/* Noon UTC of a day. A journal entry is dated by the UTC day of its time, so noon keeps the day. */
function noonOf(day: Day): Date {
  return new Date(`${day}T12:00:00Z`);
}

/*
 * The opening entry: the stock sold, the losses before the first day, and
 * what the bank accounts held. Each bank account gets the same opening
 * balance and day, so the bank pages, reconcile and the ledger agree.
 */
function writeOpening(plan: DemoPlan): Record<PlanAccountName, string> {
  const opening = plan.opening;

  ledger.addRules(plan.rules);

  ledger.post({
    postedOn: plan.startDay,
    memo: "Opening balances: stock sold, losses to date and cash on hand",
    source: "demo",
    sourceId: "opening",
    lines: [
      { code: "1010", debitCents: opening.checkingCents, creditCents: 0 },
      { code: "1020", debitCents: opening.savingsCents, creditCents: 0 },
      { code: "3900", debitCents: opening.accumulatedLossCents, creditCents: 0 },
      { code: "2010", debitCents: 0, creditCents: opening.cardOwedCents },
      { code: "3000", debitCents: 0, creditCents: opening.commonStockCents },
      { code: "3100", debitCents: 0, creditCents: opening.preferredStockCents },
    ],
  });

  const stored = bankFeeds.listAccounts();
  const ids = { checking: "", savings: "", card: "" };

  for (const name of ["checking", "savings", "card"] as const) {
    const planned = plan.accounts[name];
    const ledgerAccountId = ledger.findAccount(planned.ledgerAccountCode).id;
    const account = stored.find((each) => each.ledgerAccountId === ledgerAccountId);

    if (!account) {
      throw new Error(`No bank account posts to ledger account ${planned.ledgerAccountCode}.`);
    }

    bankFeeds.upsertAccount({
      id: account.id,
      name: account.name,
      kind: account.kind,
      openingBalanceCents: planned.openingBalanceCents,
      openingBalanceOn: plan.startDay,
    });

    ids[name] = account.id;
  }

  return ids;
}

/*
 * A pay run of the plan as payroll records it, with the lines and the two
 * withdrawals ADP's Payroll Summary gives a run: net pay as one bank debit,
 * and the taxes as another.
 */
function payRunInput(payRun: PlanPayRun): payroll.PayRunInput {
  const taxWithheldCents = payRun.lines.reduce((total, line) => total + line.taxWithheldCents, 0);

  return {
    vendor: PAYROLL_VENDOR,
    paidOn: payRun.payDate,
    grossCents: payRun.grossCents,
    employeeTaxesCents: taxWithheldCents,
    employerTaxesCents: payRun.employerTaxesCents,
    benefitsEmployerCents: 0,
    deductionsCents: 0,
    netPayCents: payRun.netPayCents,
    totalCents: payRun.totalCents,
    details: {
      employees: payRun.lines.length,
      earnings: { "Total Paid": payRun.grossCents },
      employeeTaxes: { "Tax Withheld": taxWithheldCents },
      employerTaxes: { "Employer Liability": payRun.employerTaxesCents },
      deductions: {},
      employerBenefits: {},
      withdrawals: [
        { kind: WithdrawalKind.NetPay, amountCents: payRun.netPayCents },
        { kind: WithdrawalKind.Taxes, amountCents: payRun.totalCents - payRun.netPayCents },
      ],
      notes: [],
    },
  };
}

/* Records the pay runs. Each one posts its journal entry through onPayRun. */
async function writePayroll(plan: DemoPlan): Promise<void> {
  for (const payRun of plan.payRuns) {
    const recorded = await payroll.recordPayRun(payRunInput(payRun));

    if (!recorded.isNew) {
      throw new Error(`The demo pay run of ${payRun.payDate} was already recorded.`);
    }
  }
}

/* The subscription the demo customer signs in to, which the plan chose. */
function demoCustomerSubscription(plan: DemoPlan): PlanSubscription {
  const found = plan.subscriptions.find((subscription) => subscription.key === plan.demoSubscriptionKey);

  if (!found) {
    throw new Error(`The plan has no subscription ${plan.demoSubscriptionKey} for the demo customer.`);
  }

  return found;
}

/** One moment of a subscription's history: from this day it had this status and this many seats. */
export interface SubscriptionStep {
  on: Day;
  status: SubscriptionStatus;
  quantity: number;
}

/**
 * The history of a subscription as billing keeps it, oldest first: the
 * states of the plan at which its status or its number of seats changed.
 * It starts in its trial, or active when it began with a change of plan.
 * The first payment ends the trial, a failed renewal makes it past due
 * until the retry is paid, and a subscription that ended is canceled from
 * that day.
 *
 * The subscription metrics read recurring revenue on a past day from this
 * history, so each step is written to billing on its own day.
 */
export function subscriptionSteps(subscription: PlanSubscription): SubscriptionStep[] {
  const steps: SubscriptionStep[] = [];

  for (const state of subscription.states) {
    const last = steps[steps.length - 1];

    if (!last || last.status !== state.status || last.quantity !== state.quantity) {
      steps.push({ on: state.on, status: state.status, quantity: state.quantity });
    }
  }

  return steps;
}

/*
 * The three products and their six prices, the customers and their
 * subscriptions, then every payment, refund and payout in the order they
 * happened. Each payment, refund and payout posts its journal entry through
 * billing's hooks. Last, one customer is given the demo customer user, and
 * billing reports that user's plan to onPlanChanged.
 *
 * The products and prices carry no Stripe id, so the first checkout of a
 * price creates it in whichever Stripe account the app is connected to.
 * Each product has the trial the plan's subscriptions started with, which
 * the pricing page and the checkout read from the product.
 *
 * Every subscription is recorded as one Stripe bills, except the demo
 * customer's, which has the vendor "test", as a subscription billing's
 * test checkout starts. With no Stripe key the demo customer then switches
 * plan, cancels and resumes on the account page, and billing's renewal job
 * bills the next period. The payments it has had are Stripe's, with
 * Stripe's fee, so the payouts and the bank deposits still add up.
 */
async function writeBilling(plan: DemoPlan): Promise<void> {
  const productIds = new Map<PlanTier, string>();

  for (const tier of Object.keys(PRODUCTS) as PlanTier[]) {
    const product = billing.upsertProduct({
      name: PRODUCTS[tier].name,
      description: PRODUCTS[tier].description,
      features: PRODUCTS[tier].features,
      trialDays: TRIAL_DAYS,
    });

    productIds.set(tier, product.id);
  }

  const priceIds = new Map<string, string>();

  for (const price of PRICES) {
    const stored = billing.upsertPrice({
      productId: productIds.get(price.tier) ?? "",
      amountCents: price.amountCents,
      interval: price.interval,
    });

    priceIds.set(price.key, stored.id);
  }

  const customerIds = new Map<string, string>();
  const subscriptionIds = new Map<string, string>();
  const paymentIds = new Map<string, string>();

  for (const customer of plan.customers) {
    const stored = billing.upsertCustomer({
      email: customer.email,
      name: customer.name,
      vendor: "stripe",
      vendorId: customer.key,
    });

    customerIds.set(customer.key, stored.id);
  }

  // Each subscription is written once for each step of its history, on
  // the step's own day, so billing keeps a row of history for it. The last
  // write also carries the dates the subscription has now.
  const demoKey = demoCustomerSubscription(plan).key;

  for (const subscription of plan.subscriptions) {
    const steps = subscriptionSteps(subscription);

    const written = {
      customerId: customerIds.get(subscription.customerKey) ?? "",
      priceId: priceIds.get(priceKey(subscription.tier, subscription.interval)),
      startedAt: noonOf(subscription.startedOn),
      trialEndsAt: subscription.trialEnd ? noonOf(subscription.trialEnd) : null,
      vendor: subscription.key === demoKey ? TEST_VENDOR : "stripe",
      vendorId: subscription.key,
    };

    for (const step of steps.slice(0, -1)) {
      await billing.upsertSubscription({
        ...written,
        status: step.status,
        quantity: step.quantity,
        changedAt: noonOf(step.on),
      });
    }

    const stored = await billing.upsertSubscription({
      ...written,
      status: subscription.status,
      quantity: subscription.quantity,
      changedAt: noonOf(steps[steps.length - 1].on),
      currentPeriodEndsAt: noonOf(subscription.currentPeriodEnd),
      canceledAt: subscription.canceledOn ? noonOf(subscription.canceledOn) : null,
      endedAt: subscription.endedOn ? noonOf(subscription.endedOn) : null,
    });

    subscriptionIds.set(subscription.key, stored.id);
  }

  for (const payment of plan.payments) {
    const recorded = await billing.recordPayment({
      vendor: "stripe",
      vendorId: payment.key,
      customerId: customerIds.get(payment.customerKey),
      subscriptionId: subscriptionIds.get(payment.subscriptionKey),
      occurredAt: noonOf(payment.paidOn),
      grossCents: payment.grossCents,
      feeCents: payment.feeCents,
      description: payment.description,
    });

    paymentIds.set(payment.key, recorded.record.id);
  }

  for (const refund of plan.refunds) {
    await billing.recordRefund({
      vendor: "stripe",
      vendorId: refund.key,
      paymentId: paymentIds.get(refund.paymentKey) ?? "",
      occurredAt: noonOf(refund.refundedOn),
      amountCents: refund.amountCents,
      feeRefundedCents: 0,
    });
  }

  for (const payout of plan.payouts) {
    await billing.recordPayout({
      vendor: "stripe",
      vendorId: payout.key,
      occurredAt: noonOf(payout.paidOn),
      arrivalOn: payout.arrivalOn,
      amountCents: payout.amountCents,
      status: payout.status,
    });
  }

  const demoCustomer = auth.findUserByEmail(DEMO_CUSTOMER_EMAIL);

  if (!demoCustomer) {
    throw new Error(`The demo user ${DEMO_CUSTOMER_EMAIL} does not exist. Call ensureDemoUsers() first.`);
  }

  await billing.upsertCustomer({
    id: customerIds.get(demoCustomerSubscription(plan).customerKey),
    email: demoCustomer.email,
    name: demoCustomer.name,
    userId: demoCustomer.id,
  });
}

/*
 * The bank rows of each account, oldest first. Each row goes to the ledger
 * as an import: a rule posts it, or it waits on the review page. An ADP
 * debit is also reported to payroll, which matches it to its pay run, so
 * the pay runs are imported before this runs.
 */
function writeBank(plan: DemoPlan, ids: Record<PlanAccountName, string>): void {
  const reconciledBy = auth.findUserByEmail(RECONCILED_BY_EMAIL);

  if (!reconciledBy) {
    throw new Error(`The demo user ${RECONCILED_BY_EMAIL} does not exist. Call ensureDemoUsers() first.`);
  }

  for (const name of ["checking", "savings", "card"] as const) {
    const rows = plan.accounts[name].rows.map((row) => {
      return {
        postedOn: row.postedOn,
        description: row.description,
        amountCents: row.amountCents,
        fingerprint: row.key,
      };
    });

    bankFeeds.recordTransactions(ids[name], rows);
  }

  for (const statement of plan.statements) {
    const stored = bankFeeds.addStatement({
      accountId: ids[statement.account],
      periodStartsOn: statement.periodStart,
      periodEndsOn: statement.periodEnd,
      endingBalanceCents: statement.endingBalanceCents,
    });

    // Every statement of the plan is reconciled. The migration keeps
    // three of them and leaves the newest open.
    bankFeeds.markReconciled(stored.id, reconciledBy.id);
  }
}

/**
 * Writes a plan to the database: the opening balances, the pay runs, the
 * billing history, the bank rows and the statements, then the cap table
 * and the investor reports of app/demo/reports.ts. It expects the chart
 * of accounts and the bank accounts of ensureBooks(), the demo users of
 * ensureDemoUsers(), and books with no journal entry.
 *
 * All of it is one database transaction, so a failure part of the way
 * leaves no row behind.
 *
 * @server
 */
export async function writeDemoCompany(plan: DemoPlan): Promise<void> {
  await db.tx(async () => {
    const ids = writeOpening(plan);

    await writePayroll(plan);
    await writeBilling(plan);
    writeBank(plan, ids);

    // Last, because publishing a report reads the quarter's statements and
    // numbers from the books, billing and the bank rows written above, and
    // stores the cap table as it stands.
    writeDemoCapTable();
    await writeDemoReports();
  });
}
