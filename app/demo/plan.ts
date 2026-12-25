/*
 * The demo's history as plain data: fifteen months of SaaS, a fictional
 * software company that sells subscriptions to businesses. Nothing here
 * reads the clock, calls Math.random() or touches the database, so the
 * plan is always the same, and data.test.ts checks it. app/demo/data.ts
 * writes the plan through the packages, and app/demo/generate.ts turns the
 * rows into the development migration.
 *
 * The plan is dated in a fixed reference period, June 2024 through August
 * 2025, which no reader ever sees. The migration moves every day to the
 * real calendar when it is applied, and keeps only what has happened by
 * then (app/demo/seed-dates.ts says how a day is moved). The reference
 * June 2025 is the anchor month: it lands on the newest month that is the
 * third of its quarter, so the quarters of the plan are real quarters. A
 * migration applied in December shows the company as of the reference
 * June, one applied in January as of July, and one in February as of
 * August. That is why the plan runs two months past its anchor month.
 *
 * Every name, email and amount is invented.
 */
import { PayoutStatus, PriceInterval, SubscriptionStatus } from "@elements/billing/models";

/** A calendar day as text, such as "2026-12-14". */
export type Day = string;

const DAY_MS = 24 * 60 * 60 * 1000;

function timeOf(day: Day): number {
  return Date.parse(`${day}T00:00:00Z`);
}

function dayAt(time: number): Day {
  return new Date(time).toISOString().slice(0, 10);
}

/** The day a number of days after a day, or before it for a negative number. */
export function addDays(day: Day, days: number): Day {
  return dayAt(timeOf(day) + days * DAY_MS);
}

/* The day of the week of a day: 0 is Sunday and 6 is Saturday. */
function weekday(day: Day): number {
  return new Date(timeOf(day)).getUTCDay();
}

/* The number of days in a month. The month is 1 for January. */
function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function pad(value: number, width: number = 2): string {
  return String(value).padStart(width, "0");
}

/**
 * The day a number of months after a day. A day of the month the later
 * month does not have becomes that month's last day, so one month after
 * January 31 is the last day of February.
 */
export function addMonths(day: Day, months: number): Day {
  const index = Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1 + months;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  const dayOfMonth = Math.min(Number(day.slice(8, 10)), daysInMonth(year, month));

  return `${year}-${pad(month)}-${pad(dayOfMonth)}`;
}

/* The first day of a day's month. */
function monthStart(day: Day): Day {
  return `${day.slice(0, 8)}01`;
}

/** The last day of a day's month. */
export function monthEnd(day: Day): Day {
  return addDays(addMonths(monthStart(day), 1), -1);
}

/* A day of a month, given the month's first day. */
function dayInMonth(month: Day, dayOfMonth: number): Day {
  return `${month.slice(0, 8)}${pad(dayOfMonth)}`;
}

/* A day that falls on a weekend moves back to the Friday before it. */
function onOrBeforeWeekend(day: Day): Day {
  if (weekday(day) === 6) {
    return addDays(day, -1);
  }

  if (weekday(day) === 0) {
    return addDays(day, -2);
  }

  return day;
}

/*
 * A day inside a bank's description. A bank writes "250615" for
 * 2025-06-15, but the day is a reference day, so the plan writes the mark
 * {{yymmdd:2025-06-15}} and the migration puts the six digits of the real
 * day there (see textExpression in app/demo/seed-dates.ts).
 */
function dayStamp(day: Day): string {
  return `{{yymmdd:${day}}}`;
}

/** A source of numbers that looks random and is the same for the same seed. */
export interface Random {
  /** A number from 0 up to, and not including, 1. */
  next(): number;

  /** A whole number from min through max. */
  int(min: number, max: number): number;

  /** True with the given probability, from 0 to 1. */
  chance(probability: number): boolean;

  /** One item of a list. */
  pick<T>(list: readonly T[]): T;
}

/**
 * A small seeded generator (the mulberry32 algorithm). The demo never calls
 * Math.random(), so a fresh database on the same day always gets the same
 * customers, amounts and dates.
 */
export function createRandom(seed: number): Random {
  let state = seed >>> 0;

  function next(): number {
    state = (state + 0x6d2b79f5) >>> 0;

    let mixed = state;

    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);

    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  }

  function int(min: number, max: number): number {
    return min + Math.floor(next() * (max - min + 1));
  }

  return {
    next,
    int,
    chance: (probability) => next() < probability,
    pick: (list) => list[int(0, list.length - 1)],
  };
}

/* The numbers that shape the history. */

/** How many months of history the plan holds before its anchor month. */
export const HISTORY_MONTHS = 12;

/** The first day of the anchor month: the reference month the newest third month of a quarter shows. */
export const ANCHOR_MONTH: Day = "2025-06-01";

/** How many months the plan runs past its anchor month. */
export const MONTHS_AFTER_ANCHOR = 2;

/** The first and the last day of the reference period. */
export const FIRST_DAY: Day = addMonths(ANCHOR_MONTH, -HISTORY_MONTHS);
export const LAST_DAY: Day = monthEnd(addMonths(ANCHOR_MONTH, MONTHS_AFTER_ANCHOR));

/** The length of a trial in days. */
export const TRIAL_DAYS = 14;

/** The three plans, from the smallest to the largest. */
export type PlanTier = "starter" | "team" | "business";

const TIERS: PlanTier[] = ["starter", "team", "business"];

/** What one seat of each plan costs a month. A year costs ten months. */
export const MONTHLY_PRICE_CENTS: Record<PlanTier, number> = {
  starter: 9900,
  team: 29900,
  business: 79900,
};

/** What the pricing page says about a plan: its name, who it is for and what it includes. */
export interface PlanProduct {
  name: string;
  description: string;
  features: string[];
}

/**
 * The three products. The company sells quoting software to machine shops,
 * by the estimator seat. billing stores them, and the pricing page reads
 * them from billing.
 */
export const PRODUCTS: Record<PlanTier, PlanProduct> = {
  starter: {
    name: "Starter",
    description: "For one estimator who quotes from one set of shop rates.",
    features: [
      "No limit on quotes",
      "Rate tables for material, machines and setup",
      "Quantity breaks on every quote",
      "Quotes sent as a link or a PDF",
    ],
  },
  team: {
    name: "Team",
    description: "For a shop where several people quote and one signs off.",
    features: [
      "Everything in Starter",
      "Approval before a quote is sent",
      "Part templates the whole shop shares",
      "Revision history with each cost change",
      "Won and lost report by customer",
    ],
  },
  business: {
    name: "Business",
    description: "For several plants with their own rates and an ERP to feed.",
    features: [
      "Everything in Team",
      "A rate table for each plant",
      "Accepted quotes exported to your ERP",
      "Single sign-on",
      "A log of every price change",
    ],
  },
};

/** The price of one seat of a plan for one month or one year. */
export function priceCents(tier: PlanTier, interval: PriceInterval): number {
  return MONTHLY_PRICE_CENTS[tier] * (interval === PriceInterval.Year ? 10 : 1);
}

/** The key of a plan's price for an interval, such as "team_month". */
export function priceKey(tier: PlanTier, interval: PriceInterval): string {
  return `${tier}_${interval}`;
}

/* The customers who already pay on the first day. */
const CUSTOMERS_AT_START = 40;

/*
 * How fast the number of paying customers grows each month. It grows
 * slowly for the first four months, fastest for the next four, and a
 * little less fast after that, so the charts bend upward.
 */
const SLOW_MONTHS = 4;
const SURGE_MONTHS = 4;
const SLOW_GROWTH = 1.07;
const SURGE_GROWTH = 1.38;
const LATER_GROWTH = 1.29;

/*
 * The growth of each month after the anchor month. It is small, so the
 * company is about the same size whichever month of a quarter shows it.
 */
const AFTER_ANCHOR_GROWTH = 1.06;

/* The share of trials that become a paid subscription, in the first month and in the last. */
const CONVERSION_FIRST = 0.25;
const CONVERSION_LAST = 0.45;

/* The month yearly prices are first sold, and the share of new customers who then pay for a year at once. */
const YEARLY_FROM_MONTH = 4;
const YEARLY_RATE = 0.34;

/* The share of each plan's subscriptions canceled in a month. Small plans cancel more. */
const MONTHLY_CHURN: Record<PlanTier, number> = { starter: 0.019, team: 0.012, business: 0.006 };

/* The share of customers lost in a month, over all plans, used to plan how many trials to start. */
const CUSTOMER_CHURN = 0.015;

/*
 * The share of subscriptions that move up a plan or add a seat in a month,
 * in the slow months and after them, and the share that move down.
 */
const UPGRADE_RATE_SLOW = 0.03;
const UPGRADE_RATE_FAST = 0.09;
const DOWNGRADE_RATE = 0.006;

/* The share of upgrades that add a seat and keep the plan, and the most seats a subscription has. */
const SEAT_UPGRADE_SHARE = 0.35;
const MOST_SEATS = 5;

/* The share of first payments refunded a few days later. */
const REFUND_RATE = 0.015;

/*
 * From a few days before the anchor month, one renewal a day fails: the
 * subscription is past due, and the card is charged again this many days
 * later, which works. So on any day about this many subscriptions are past
 * due, whatever day the migration is applied.
 */
export const RETRY_DAYS = 5;

/* The number of pay runs in a year. */
const PAY_RUNS_PER_YEAR = 24;

/* Opening balances and the equity behind them, in cents. */
const OPENING_CHECKING_CENTS = 7031250;
const OPENING_SAVINGS_CENTS = 55212575;
const OPENING_CARD_OWED_CENTS = 418217;
const PREFERRED_STOCK_CENTS = 150000000;
const COMMON_STOCK_CENTS = 2000000;

/* The yearly interest rate the savings account pays. */
const SAVINGS_RATE = 0.036;

/*
 * Checking is kept between two balances. Under the low one it is filled
 * from savings to the target, and over the high one the amount over the
 * target moves to savings. Both move whole steps of $10,000.
 */
const CHECKING_LOW_CENTS = 6000000;
const CHECKING_TARGET_CENTS = 10000000;
const CHECKING_HIGH_CENTS = 16000000;
const TRANSFER_STEP_CENTS = 1000000;

/**
 * Stripe's fee for a card payment: 2.9 percent plus 30 cents.
 */
export function stripeFeeCents(grossCents: number): number {
  return Math.round(grossCents * 0.029) + 30;
}

/* The pieces of the plan. A key is the record's id at its vendor. */

export interface PlanPrice {
  key: string;
  tier: PlanTier;
  interval: PriceInterval;
  amountCents: number;
}

/** The six prices: each plan by the month and by the year. */
export const PRICES: PlanPrice[] = TIERS.flatMap((tier) => {
  return [PriceInterval.Month, PriceInterval.Year].map((interval) => {
    return { key: priceKey(tier, interval), tier, interval, amountCents: priceCents(tier, interval) };
  });
});

export interface PlanCustomer {
  key: string;
  name: string;
  email: string;
}

/** How a subscription stands from a day on, until its next state. */
export interface PlanSubscriptionState {
  /** The day it came to stand this way. */
  on: Day;
  status: SubscriptionStatus;

  /** The number of seats. */
  quantity: number;
  currentPeriodEnd: Day;

  /** The day the customer asked to cancel or changed plan, or the trial ended with no payment. */
  canceledOn: Day | null;

  /** The day it stopped being a subscription. */
  endedOn: Day | null;
}

/**
 * A subscription. Its status, seats and dates are how it stands on the
 * plan's last day, and `states` is how it stood on every day before, oldest
 * first. The migration gives the subscription the newest state that has
 * come by the time it is applied.
 */
export interface PlanSubscription {
  key: string;
  customerKey: string;
  tier: PlanTier;
  interval: PriceInterval;
  status: SubscriptionStatus;

  /** The day it began: the start of the trial, or the day a customer changed to this plan. */
  startedOn: Day;

  /** The day the trial ends or ended, or null for a subscription that began with a plan change. */
  trialEnd: Day | null;
  quantity: number;
  currentPeriodEnd: Day;
  canceledOn: Day | null;
  endedOn: Day | null;
  states: PlanSubscriptionState[];
}

export interface PlanPayment {
  key: string;
  customerKey: string;
  subscriptionKey: string;
  paidOn: Day;
  description: string;
  grossCents: number;
  feeCents: number;
}

export interface PlanRefund {
  key: string;
  paymentKey: string;
  refundedOn: Day;
  amountCents: number;
}

export interface PlanPayout {
  key: string;

  /** The day Stripe sent the payout. */
  paidOn: Day;

  /** The day the bank shows the deposit. */
  arrivalOn: Day;

  /** The last day whose payments and refunds are in the payout. */
  throughDay: Day;
  amountCents: number;
  status: PayoutStatus;
}

/** One employee's line of a pay run. */
export interface PlanPayLine {
  name: string;
  grossCents: number;
  taxWithheldCents: number;
  netPayCents: number;
  employerTaxesCents: number;
}

export interface PlanPayRun {
  payDate: Day;
  lines: PlanPayLine[];
  grossCents: number;
  netPayCents: number;
  employerTaxesCents: number;

  /** Gross pay plus the employer's taxes: what ADP takes from the bank. */
  totalCents: number;
}

/** A bank transaction. A negative amount is money leaving the account. */
export interface PlanBankRow {
  key: string;
  postedOn: Day;
  description: string;
  amountCents: number;
}

export type PlanAccountName = "checking" | "savings" | "card";

export interface PlanBankAccount {
  /** The ledger account the bank account posts to. */
  ledgerAccountCode: string;

  /** The balance in the bank's sign: a balance owed on a card is negative. */
  openingBalanceCents: number;
  rows: PlanBankRow[];
}

export interface PlanStatement {
  account: PlanAccountName;
  periodStart: Day;
  periodEnd: Day;
  endingBalanceCents: number;
}

/** A bank row no rule matches, and how many days before the day the migration is applied it is dated. */
export interface PlanReviewRow {
  key: string;
  daysAgo: number;
}

export interface PlanRule {
  pattern: string;
  code: string;
}

export interface PlanOpening {
  checkingCents: number;
  savingsCents: number;
  cardOwedCents: number;
  preferredStockCents: number;
  commonStockCents: number;

  /** The losses before the first day, which make the balance sheet balance. */
  accumulatedLossCents: number;
}

export interface DemoPlan {
  startDay: Day;

  /** The first day of the anchor month. */
  anchorMonth: Day;
  lastDay: Day;
  opening: PlanOpening;
  rules: PlanRule[];
  customers: PlanCustomer[];
  subscriptions: PlanSubscription[];
  payments: PlanPayment[];
  refunds: PlanRefund[];
  payouts: PlanPayout[];
  payRuns: PlanPayRun[];
  accounts: Record<PlanAccountName, PlanBankAccount>;
  statements: PlanStatement[];

  /** The bank rows no rule matches, which wait on the review page. */
  review: PlanReviewRow[];

  /** The keys of those rows. */
  reviewKeys: string[];

  /** The key of the subscription the demo customer signs in to. */
  demoSubscriptionKey: string;
}

/**
 * Rules for the vendors that charge again and again, so their bank rows
 * post with no person choosing an account.
 */
export const DEMO_RULES: PlanRule[] = [
  { pattern: "ANTHROPIC", code: "5300" },
  { pattern: "AMAZON WEB SERVICES", code: "5200" },
  { pattern: "GITHUB", code: "6100" },
  { pattern: "GOOGLE WORKSPACE", code: "6100" },
  { pattern: "FIGMA", code: "6100" },
  { pattern: "LINEAR", code: "6100" },
  { pattern: "NOTION", code: "6100" },
  { pattern: "SLACK", code: "6100" },
  { pattern: "CLOUDFLARE", code: "6100" },
  { pattern: "1PASSWORD", code: "6100" },
  { pattern: "ZOOM", code: "6100" },
  { pattern: "INTERCOM", code: "6100" },
  { pattern: "BRIGHTWATER DESIGN", code: "6200" },
  { pattern: "HALVORSEN PRICE", code: "6300" },
  { pattern: "LARKSPUR TAX", code: "6310" },
  { pattern: "NORTHFIELD MUTUAL", code: "6700" },
  { pattern: "DELAWARE CORP TAX", code: "6900" },
];

/* A software subscription on the card: the day of the month it charges and its price. */
interface CardSubscription {
  description: string;
  dayOfMonth: number;
  cents: number;
}

/*
 * Ten software subscriptions at their price for a team of five, about
 * $2,000 a month together. Each is charged by the seat, so the price
 * follows the number of employees.
 */
const CARD_SUBSCRIPTIONS: CardSubscription[] = [
  { description: "GOOGLE *GOOGLE WORKSPACE CC@GOOGLE.COM CA", dayOfMonth: 1, cents: 14400 },
  { description: "GITHUB, INC. GITHUB.COM CA", dayOfMonth: 4, cents: 42000 },
  { description: "SLACK T04K2M7QX SLACK.COM CA", dayOfMonth: 7, cents: 26250 },
  { description: "FIGMA MONTHLY RENEWAL FIGMA.COM CA", dayOfMonth: 9, cents: 22500 },
  { description: "LINEAR.APP SUBSCRIPTION CA", dayOfMonth: 12, cents: 16000 },
  { description: "INTERCOM.COM SAN FRANCISCO CA", dayOfMonth: 14, cents: 29000 },
  { description: "NOTION LABS, INC. NOTION.SO CA", dayOfMonth: 17, cents: 12000 },
  { description: "CLOUDFLARE CLOUDFLARE.COM CA", dayOfMonth: 20, cents: 25000 },
  { description: "1PASSWORD TORONTO ON", dayOfMonth: 23, cents: 9975 },
  { description: "ZOOM.US 888-799-9666 CA", dayOfMonth: 26, cents: 7995 },
];

/* A bank row no rule matches, a number of days before the day the migration is applied. */
interface ReviewItem {
  account: PlanAccountName;
  daysAgo: number;
  description: string;
  cents: number;
}

/*
 * The newest bank rows have no rule, so the review page has work on it.
 * Some name what was bought (a software vendor, an airline, a wire fee) and
 * some do not (a check, a mobile deposit, a payment to a person).
 */
const REVIEW_ITEMS: ReviewItem[] = [
  { account: "card", daysAgo: 12, description: "SENTRY SAN FRANCISCO CA", cents: -8900 },
  { account: "checking", daysAgo: 11, description: "BILL PAY COPPERFIELD RECRUITING ON-LINE", cents: -450000 },
  { account: "card", daysAgo: 10, description: "DELTA AIR LINES ATLANTA GA", cents: -41260 },
  { account: "card", daysAgo: 9, description: "AMAZON MKTPL*2K4RT81X0 AMZN.COM/BILL WA", cents: -13742 },
  { account: "checking", daysAgo: 8, description: "CHECK # 1042", cents: -38500 },
  { account: "card", daysAgo: 7, description: "PAYPAL *JMORALES DESIGN 402-935-7733 CA", cents: -85000 },
  { account: "checking", daysAgo: 6, description: "MOBILE DEPOSIT : REF NUMBER :412208830112", cents: 240000 },
  { account: "card", daysAgo: 5, description: "SQ *HARBOR STREET COFFEE OAKLAND CA", cents: -6875 },
  { account: "card", daysAgo: 4, description: "APPLE.COM/BILL CUPERTINO CA", cents: -249900 },
  { account: "checking", daysAgo: 3, description: "ZELLE TO RIVERA DANA REF #PP0RK2M9XQ", cents: -60000 },
  { account: "card", daysAgo: 2, description: "POSTMARK EMAIL SERVICE POSTMARKAPP.COM PA", cents: -8500 },
  { account: "checking", daysAgo: 1, description: "WIRE TRANS SVC CHARGE - SEQUENCE: 261204018822", cents: -3000 },
  { account: "card", daysAgo: 1, description: "USPS PO 0512340098 OAKLAND CA", cents: -985 },
];

const FIRST_NAMES = [
  "Maya", "Jonas", "Priya", "Mateo", "Ingrid", "Tobias", "Amara", "Felix", "Noor", "Callum",
  "Sofia", "Dmitri", "Leila", "Henrik", "Yuki", "Rafael", "Greta", "Samir", "Elena", "Kofi",
  "Anika", "Lucas", "Mirela", "Owen", "Thandi", "Viktor", "Carmen", "Idris", "Hana", "Pavel",
  "Rosa", "Emil", "Zara", "Bruno", "Linnea", "Tariq", "Odette", "Marek", "Nadia", "Silas",
];

const LAST_NAMES = [
  "Lindqvist", "Okafor", "Varga", "Castellan", "Brandt", "Achterberg", "Moreau", "Tanaka",
  "Halloran", "Petrenko", "Esposito", "Nakamura", "Oyelaran", "Dvorak", "Sandoval", "Keller",
  "Abernathy", "Rahimi", "Johansson", "Mbeki", "Fontaine", "Kowalczyk", "Ibarra", "Thackeray",
  "Vasquez", "Lindholm", "Osei", "Marchetti", "Novak", "Whitlock", "Arslan", "Bergstrom",
];

const COMPANIES = [
  "harborlight", "pinecrestlabs", "bluefern", "tallgrass", "quietriver", "ironbark",
  "saltmarsh", "copperline", "driftwood", "foxglove", "lanternworks", "mapleroot",
  "nimbusforge", "oakhollow", "paperkite", "redcedar", "stonebridge", "larchmont",
  "umberfield", "violetpeak", "willowbend", "amberjack", "birchbay", "cloudberry",
  "dunegrass", "emberwell", "fernhill", "goldfinch", "hazelnook", "juniperpost",
];

/* What the subscription timeline produces before payouts and bank rows. */
interface Timeline {
  customers: PlanCustomer[];
  subscriptions: PlanSubscription[];
  demoSubscriptionKey: string;
  payments: PlanPayment[];
  refunds: PlanRefund[];
}

/* A payment before its key is known. Keys are given in date order at the end. */
interface DraftPayment {
  customerKey: string;
  subscriptionKey: string;
  paidOn: Day;
  description: string;
  grossCents: number;
  refundedOn: Day | null;
}

/* What a payment says it is for: "SaaS Team, monthly", or "2 x" the same for two seats. */
function paymentDescription(subscription: PlanSubscription): string {
  const tier = subscription.tier[0].toUpperCase() + subscription.tier.slice(1);
  const interval = subscription.interval === PriceInterval.Year ? "yearly" : "monthly";
  const seats = subscription.quantity > 1 ? `${subscription.quantity} x ` : "";

  return `${seats}SaaS ${tier}, ${interval}`;
}

/* A plan drawn from shares of Starter and Team. The rest is Business. */
function drawTier(random: Random, starterShare: number, teamShare: number): PlanTier {
  const drawn = random.next();

  if (drawn < starterShare) {
    return "starter";
  }

  return drawn < starterShare + teamShare ? "team" : "business";
}

/* What changes when something happens to a subscription. What is left out stays as it was. */
type StateChange = Partial<Omit<PlanSubscriptionState, "on">>;

/* How a subscription stands, as a state that began on a day. */
function stateOf(subscription: PlanSubscription, on: Day): PlanSubscriptionState {
  return {
    on,
    status: subscription.status,
    quantity: subscription.quantity,
    currentPeriodEnd: subscription.currentPeriodEnd,
    canceledOn: subscription.canceledOn,
    endedOn: subscription.endedOn,
  };
}

/* The subscription after something happened to it on a day, with that day's state added to its history. */
function changed(subscription: PlanSubscription, on: Day, change: StateChange): PlanSubscription {
  const next = { ...subscription, ...change };

  return { ...next, states: [...subscription.states, stateOf(next, on)] };
}

/* The subscription standing as the last state of a history says. */
function standingAs(subscription: PlanSubscription, states: PlanSubscriptionState[]): PlanSubscription {
  const { on, ...last } = states[states.length - 1];

  return { ...subscription, ...last, states };
}

/* The subscriptions and payments as they are built, and the functions that add to them. */
class Billing {
  subscriptions: PlanSubscription[] = [];
  payments: DraftPayment[] = [];

  constructor(
    private random: Random,
    private startDay: Day,
    private lastDay: Day,
  ) {}

  /* Adds a subscription in its trial, or one with no trial when trialEnd is null. */
  start(
    customerKey: string,
    startedOn: Day,
    trialEnd: Day | null,
    tier: PlanTier,
    interval: PriceInterval,
    quantity: number,
  ): PlanSubscription {
    const started: PlanSubscription = {
      key: `demo_sub_${pad(this.subscriptions.length + 1, 4)}`,
      customerKey,
      tier,
      interval,
      status: trialEnd === null ? SubscriptionStatus.Active : SubscriptionStatus.Trialing,
      startedOn,
      trialEnd,
      quantity,
      currentPeriodEnd: trialEnd ?? startedOn,
      canceledOn: null,
      endedOn: null,
      states: [],
    };

    const subscription = changed(started, startedOn, {});

    this.subscriptions.push(subscription);

    return subscription;
  }

  /* The subscription with a key as it stands now. */
  find(key: string): PlanSubscription {
    return this.subscriptions[Number(key.slice(-4)) - 1];
  }

  /* A trial ended and the customer did not pay. */
  endTrial(subscription: PlanSubscription, on: Day): void {
    this.save(changed(subscription, on, { status: SubscriptionStatus.Canceled, canceledOn: on, endedOn: on }));
  }

  /* Stores the newer copy of a subscription in place of the one with the same key. */
  save(subscription: PlanSubscription): void {
    this.subscriptions[Number(subscription.key.slice(-4)) - 1] = subscription;
  }

  /*
   * A customer changes plan on a renewal day. The subscription to the old
   * plan ends that day and a subscription to the new plan starts, with no
   * trial, so the history of each plan's price stays true.
   */
  private changeTier(current: PlanSubscription, tier: PlanTier, on: Day): PlanSubscription {
    const ended = { status: SubscriptionStatus.Canceled, currentPeriodEnd: on, canceledOn: on, endedOn: on };

    this.save(changed(current, on, ended));

    return this.start(current.customerKey, on, null, tier, current.interval, current.quantity);
  }

  /*
   * The subscription after the change a renewal day brings, if any. An
   * upgrade adds a seat or moves up a plan, and a downgrade drops a seat or
   * moves down a plan. `drawn` is a number from 0 to 1: the low end is an
   * upgrade and the high end is a downgrade.
   */
  private renewed(current: PlanSubscription, drawn: number, bySeat: boolean, on: Day): PlanSubscription {
    const tierIndex = TIERS.indexOf(current.tier);
    const slow = on < addMonths(this.startDay, SLOW_MONTHS);

    if (drawn < (slow ? UPGRADE_RATE_SLOW : UPGRADE_RATE_FAST)) {
      if ((bySeat || current.tier === "business") && current.quantity < MOST_SEATS) {
        return { ...current, quantity: current.quantity + 1 };
      }

      return current.tier === "business" ? current : this.changeTier(current, TIERS[tierIndex + 1], on);
    }

    if (drawn > 1 - DOWNGRADE_RATE) {
      if (current.quantity > 1) {
        return { ...current, quantity: current.quantity - 1 };
      }

      return current.tier === "starter" ? current : this.changeTier(current, TIERS[tierIndex - 1], on);
    }

    return current;
  }

  /*
   * Bills one customer from a first paid day to the last day of the plan:
   * a payment each month or year, a small chance each month of an upgrade
   * or a downgrade, a small chance that the customer cancels, and for a
   * new customer a small chance that the first payment is refunded.
   *
   * A customer who cancels keeps the subscription to the end of the period
   * paid for. Until that day the subscription is active with the day of
   * the request on it, and from that day it is canceled.
   *
   * Each of these is a state of the subscription on its own day, so the
   * history says how the subscription stood on any day.
   */
  bill(subscription: PlanSubscription, firstPaidOn: Day, mayRefund: boolean): void {
    const step = subscription.interval === PriceInterval.Year ? 12 : 1;
    let current = subscription;

    for (let period = 0; ; period++) {
      const paidOn = addMonths(firstPaidOn, period * step);
      const periodEnd = addMonths(firstPaidOn, (period + 1) * step);

      if (paidOn > this.lastDay) {
        return;
      }

      // Every number a period uses is drawn before any is used, so one
      // customer's outcome does not move the numbers the next one draws.
      const change = this.random.next();
      const bySeat = this.random.chance(SEAT_UPGRADE_SHARE);
      const refundAfter = this.random.int(1, 5);
      const refunds = this.random.chance(REFUND_RATE);
      const cancelAfter = this.random.int(2, 26);
      const cancel = this.random.next();

      if (period > 0 && step === 1) {
        current = this.renewed(current, change, bySeat, paidOn);
      }

      const payment: DraftPayment = {
        customerKey: current.customerKey,
        subscriptionKey: current.key,
        paidOn,
        description: paymentDescription(current),
        grossCents: priceCents(current.tier, current.interval) * current.quantity,
        refundedOn: null,
      };

      const refundedOn = addDays(paidOn, refundAfter);
      const canceledOn = addDays(paidOn, cancelAfter);

      this.payments.push(payment);
      current = changed(current, paidOn, { status: SubscriptionStatus.Active, currentPeriodEnd: periodEnd });
      this.save(current);

      if (period === 0 && mayRefund && refunds && refundedOn <= this.lastDay) {
        const refunded = { status: SubscriptionStatus.Canceled, canceledOn: refundedOn, endedOn: refundedOn };

        payment.refundedOn = refundedOn;
        this.save(changed(current, refundedOn, refunded));

        return;
      }

      if (step === 1 && cancel < MONTHLY_CHURN[current.tier] && canceledOn <= this.lastDay) {
        current = changed(current, canceledOn, { canceledOn });

        if (periodEnd <= this.lastDay) {
          current = changed(current, periodEnd, { status: SubscriptionStatus.Canceled, endedOn: periodEnd });
        }

        this.save(current);

        return;
      }
    }
  }

  /*
   * True for a renewal that can fail and be paid on the retry: a payment
   * by the month, not the subscription's first and for the same amount as
   * the one before, of a subscription that never cancels and has not
   * failed already.
   */
  private canFail(payment: DraftPayment, failed: Set<string>): boolean {
    const subscription = this.find(payment.subscriptionKey);
    const own = this.payments.filter((each) => each.subscriptionKey === subscription.key);
    const before = own[own.indexOf(payment) - 1];
    const renews = subscription.status === SubscriptionStatus.Active && subscription.canceledOn === null;

    return renews
      && subscription.interval === PriceInterval.Month
      && !failed.has(subscription.key)
      && before !== undefined
      && before.grossCents === payment.grossCents;
  }

  /*
   * One renewal fails on each day from a day on: the subscription is past
   * due from the day the payment was due, and active again RETRY_DAYS
   * later, when the payment is made. A retry after the plan's last day
   * never happens in the plan, so that payment is taken out and the
   * subscription ends the plan past due. `never` holds the keys of
   * subscriptions that must not fail.
   */
  failRenewals(from: Day, never: Set<string>): void {
    const failed = new Set(never);

    for (let day = from; day <= this.lastDay; day = addDays(day, 1)) {
      const payment = this.payments.find((each) => each.paidOn === day && this.canFail(each, failed));

      if (!payment) {
        continue;
      }

      const subscription = this.find(payment.subscriptionKey);
      const retryOn = addDays(day, RETRY_DAYS);
      const states: PlanSubscriptionState[] = [];

      for (const state of subscription.states) {
        if (state.on !== day) {
          states.push(state);

          continue;
        }

        states.push({ ...state, status: SubscriptionStatus.PastDue, currentPeriodEnd: day });

        if (retryOn <= this.lastDay) {
          states.push({ ...state, on: retryOn });
        }
      }

      if (retryOn <= this.lastDay) {
        payment.paidOn = retryOn;
      }
      else {
        this.payments.splice(this.payments.indexOf(payment), 1);
      }

      failed.add(subscription.key);
      this.save(standingAs(subscription, states));
    }
  }
}

/* A customer with an invented name and an email on the .test domain, which no real person has. */
function inventCustomer(random: Random, number: number, taken: Set<string>): PlanCustomer {
  const first = random.pick(FIRST_NAMES);
  const last = random.pick(LAST_NAMES);
  const company = random.pick(COMPANIES);
  let email = `${first}.${last}@${company}.test`.toLowerCase();

  if (taken.has(email)) {
    email = `${first}.${last}${number}@${company}.test`.toLowerCase();
  }

  taken.add(email);

  return { key: `demo_cus_${pad(number, 4)}`, name: `${first} ${last}`, email };
}

/* The number of paying customers the company aims for a number of months after the first day. */
function targetCustomers(month: number): number {
  const anchor = HISTORY_MONTHS + 1;
  const slow = Math.min(month, SLOW_MONTHS);
  const surge = Math.min(Math.max(month - SLOW_MONTHS, 0), SURGE_MONTHS);
  const later = Math.min(Math.max(month - SLOW_MONTHS - SURGE_MONTHS, 0), anchor - SLOW_MONTHS - SURGE_MONTHS);
  const after = Math.max(month - anchor, 0);
  const grown = SLOW_GROWTH ** slow * SURGE_GROWTH ** surge * LATER_GROWTH ** later * AFTER_ANCHOR_GROWTH ** after;

  return CUSTOMERS_AT_START * grown;
}

/* The share of a month's trials that pay. It rises through the year as the product gets better. */
function conversionIn(month: number): number {
  const through = Math.min(month / HISTORY_MONTHS, 1);

  return CONVERSION_FIRST + (CONVERSION_LAST - CONVERSION_FIRST) * through;
}

/*
 * How many trials start in a month: enough that the ones that pay add the
 * customers the month aims for and replace the ones who cancel, give or
 * take a tenth.
 */
function trialsInMonth(random: Random, month: number): number {
  const added = targetCustomers(month + 1) - targetCustomers(month);
  const lost = targetCustomers(month) * CUSTOMER_CHURN;
  const uneven = 0.9 + 0.2 * random.next();

  return Math.round(((added + lost) / conversionIn(month)) * uneven);
}

/* The first monthly renewal of a subscription after a day, given the day it first paid. */
function firstRenewalAfter(firstPaidOn: Day, after: Day): Day {
  let months = 0;

  while (addMonths(firstPaidOn, months) <= after) {
    months += 1;
  }

  return addMonths(firstPaidOn, months);
}

/**
 * The customers, their subscriptions and every payment and refund, from the
 * first day to the last.
 *
 * The company is older than the history, so it starts with customers who
 * already pay by the month. Each started a trial some time in the two years
 * before, and its first payment in the history is its first renewal after
 * the first day.
 *
 * After that, customers start 14 day trials, a few each month at first and
 * many more later. A quarter of them pay when the trial ends at first and
 * nearly half by the end, by the month or for a year at once, and the
 * others end with no payment. A paying customer may add a seat, change plan
 * or cancel.
 */
export function subscriptionTimeline(random: Random, startDay: Day, anchorMonth: Day, lastDay: Day): Timeline {
  const customers: PlanCustomer[] = [];
  const emails = new Set<string>();
  const billing = new Billing(random, startDay, lastDay);

  for (let number = 0; number < CUSTOMERS_AT_START; number++) {
    const startedOn = addDays(startDay, -random.int(20, 540));
    const tier = drawTier(random, 0.5, 0.42);
    const quantity = random.chance(0.1) ? 2 : 1;
    const customer = inventCustomer(random, customers.length + 1, emails);
    const trialEnd = addDays(startedOn, TRIAL_DAYS);
    const subscription = billing.start(customer.key, startedOn, trialEnd, tier, PriceInterval.Month, quantity);

    customers.push(customer);
    billing.bill(subscription, firstRenewalAfter(trialEnd, startDay), false);
  }

  for (let month = 0; addMonths(startDay, month) <= lastDay; month++) {
    const first = addMonths(startDay, month);
    const days = daysInMonth(Number(first.slice(0, 4)), Number(first.slice(5, 7)));
    const trials = trialsInMonth(random, month);

    for (let trial = 0; trial < trials; trial++) {
      // Every number a trial uses is drawn before any is used, so the
      // generator moves the same distance for every trial.
      const signedUpOn = addDays(first, random.int(0, days - 1));
      const converts = random.chance(conversionIn(month));
      const wantsYear = random.chance(YEARLY_RATE);
      const tier = drawTier(random, 0.62, 0.31);
      const interval = wantsYear && month >= YEARLY_FROM_MONTH ? PriceInterval.Year : PriceInterval.Month;

      if (signedUpOn > lastDay) {
        continue;
      }

      const customer = inventCustomer(random, customers.length + 1, emails);
      const trialEnd = addDays(signedUpOn, TRIAL_DAYS);
      const subscription = billing.start(customer.key, signedUpOn, trialEnd, tier, interval, 1);

      customers.push(customer);

      if (trialEnd > lastDay) {
        continue;
      }

      if (!converts) {
        billing.endTrial(subscription, trialEnd);

        continue;
      }

      billing.bill(subscription, trialEnd, true);
    }
  }

  const demoSubscriptionKey = demoSubscription(billing.subscriptions, startDay).key;

  billing.failRenewals(addDays(anchorMonth, -RETRY_DAYS), new Set([demoSubscriptionKey]));

  return {
    customers,
    subscriptions: billing.subscriptions,
    demoSubscriptionKey,
    ...keyedPayments(billing.payments),
  };
}

/*
 * The subscription the demo customer signs in to: the oldest Team plan
 * paid by the month that began before the first day and never changes
 * plan, cancels or ends. It is running on every day of the plan, so the
 * account page shows a plan whatever day the migration is applied.
 */
function demoSubscription(subscriptions: PlanSubscription[], startDay: Day): PlanSubscription {
  const found = subscriptions.find((subscription) => {
    return subscription.tier === "team"
      && subscription.interval === PriceInterval.Month
      && subscription.startedOn < startDay
      && subscription.status === SubscriptionStatus.Active
      && subscription.canceledOn === null
      && subscription.endedOn === null;
  });

  if (!found) {
    throw new Error("The plan has no monthly Team subscription that runs from the first day to the last.");
  }

  return found;
}

/* Gives each payment and refund its key, in the order they happened. */
function keyedPayments(drafts: DraftPayment[]): { payments: PlanPayment[]; refunds: PlanRefund[] } {
  const ordered = drafts.toSorted((a, b) => {
    return a.paidOn.localeCompare(b.paidOn) || a.subscriptionKey.localeCompare(b.subscriptionKey);
  });

  const payments: PlanPayment[] = [];
  const refunds: PlanRefund[] = [];

  for (const draft of ordered) {
    const payment: PlanPayment = {
      key: `demo_pi_${pad(payments.length + 1, 5)}`,
      customerKey: draft.customerKey,
      subscriptionKey: draft.subscriptionKey,
      paidOn: draft.paidOn,
      description: draft.description,
      grossCents: draft.grossCents,
      feeCents: stripeFeeCents(draft.grossCents),
    };

    payments.push(payment);

    if (draft.refundedOn) {
      refunds.push({
        key: `demo_re_${pad(refunds.length + 1, 4)}`,
        paymentKey: payment.key,
        refundedOn: draft.refundedOn,
        amountCents: payment.grossCents,
      });
    }
  }

  refunds.sort((a, b) => a.refundedOn.localeCompare(b.refundedOn) || a.key.localeCompare(b.key));

  return { payments, refunds };
}

/**
 * What Stripe holds for the company at the end of a day: every payment less
 * its fee, less every refund, through that day. Stripe keeps the fee of a
 * refunded payment.
 */
export function stripeNetCents(
  payments: PlanPayment[],
  refunds: PlanRefund[],
  through: Day,
): number {
  let cents = 0;

  for (const payment of payments) {
    if (payment.paidOn <= through) {
      cents += payment.grossCents - payment.feeCents;
    }
  }

  for (const refund of refunds) {
    if (refund.refundedOn <= through) {
      cents -= refund.amountCents;
    }
  }

  return cents;
}

/** What was refunded through a day, in cents. */
export function refundedCents(refunds: PlanRefund[], through: Day): number {
  return refunds.reduce((sum, refund) => sum + (refund.refundedOn <= through ? refund.amountCents : 0), 0);
}

/**
 * A payout every Monday, of everything Stripe took in through the Saturday
 * before it that an earlier payout has not paid. The bank shows the deposit
 * two days later, and a payout the bank has not shown by the last day is
 * still in transit.
 */
export function weeklyPayouts(
  payments: PlanPayment[],
  refunds: PlanRefund[],
  startDay: Day,
  lastDay: Day,
): PlanPayout[] {
  const payouts: PlanPayout[] = [];
  let paidOutCents = 0;
  let monday = startDay;

  while (weekday(monday) !== 1) {
    monday = addDays(monday, 1);
  }

  for (; monday <= lastDay; monday = addDays(monday, 7)) {
    const throughDay = addDays(monday, -2);

    // A refund made after the Saturday has already left the balance, so it
    // comes off this payout. Without it the balance would go below zero.
    const sinceCents = refundedCents(refunds, monday) - refundedCents(refunds, throughDay);
    const amountCents = stripeNetCents(payments, refunds, throughDay) - sinceCents - paidOutCents;

    // A week with nothing to pay, or with more refunded than paid, has no
    // payout, and its amount is carried into the next week.
    if (amountCents <= 0) {
      continue;
    }

    const arrivalOn = addDays(monday, 2);

    payouts.push({
      key: `demo_po_${pad(payouts.length + 1, 4)}`,
      paidOn: monday,
      arrivalOn,
      throughDay,
      amountCents,
      status: arrivalOn <= lastDay ? PayoutStatus.Paid : PayoutStatus.InTransit,
    });

    paidOutCents += amountCents;
  }

  return payouts;
}

/* An employee on the payroll. hiredAfterMonths is when a later hire starts, counted from the first day. */
interface Employee {
  name: string;
  salaryCents: number;
  hiredAfterMonths: number;
}

/* Seven invented people. Three are there from the first day and four are hired as revenue grows. */
const EMPLOYEES: Employee[] = [
  { name: "Calloway, Maren", salaryCents: 14000000, hiredAfterMonths: 0 },
  { name: "Okafor, Jonas", salaryCents: 12500000, hiredAfterMonths: 0 },
  { name: "Lindqvist, Theo", salaryCents: 9500000, hiredAfterMonths: 0 },
  { name: "Raman, Priya", salaryCents: 9500000, hiredAfterMonths: 5 },
  { name: "Sandoval, Elena", salaryCents: 8500000, hiredAfterMonths: 7 },
  { name: "Achterberg, Felix", salaryCents: 12000000, hiredAfterMonths: 9 },
  { name: "Mbeki, Thandi", salaryCents: 8000000, hiredAfterMonths: 11 },
];

/* The number of employees a number of months after the first day. */
function headcount(month: number): number {
  return EMPLOYEES.filter((employee) => employee.hiredAfterMonths <= month).length;
}

/* A cost that grows by the same share each month, from its amount in the first month to the last. */
function grownCents(firstCents: number, lastCents: number, month: number): number {
  return Math.round(firstCents * (lastCents / firstCents) ** (month / HISTORY_MONTHS));
}

/* The wages Social Security tax applies to in a year. The newest known year is used after it. */
function socialSecurityCapCents(year: number): number {
  if (year <= 2025) {
    return 17610000;
  }

  return 18450000;
}

/* The part of a pay run's wages under a yearly cap, given the wages paid earlier in the year. */
function underCap(grossCents: number, paidBeforeCents: number, capCents: number): number {
  return Math.min(grossCents, Math.max(capCents - paidBeforeCents, 0));
}

/*
 * One employee's line of a pay run. The employer pays Social Security tax
 * up to the yearly wage cap, Medicare tax on everything, and federal and
 * state unemployment tax on the first $7,000 of the year, so the employer's
 * taxes are highest in January and for a new hire's first pay runs.
 */
function payLine(employee: Employee, year: number, runsBefore: number): PlanPayLine {
  const grossCents = Math.round(employee.salaryCents / PAY_RUNS_PER_YEAR);
  const paidBeforeCents = grossCents * runsBefore;
  const socialSecurityWages = underCap(grossCents, paidBeforeCents, socialSecurityCapCents(year));
  const unemploymentWages = underCap(grossCents, paidBeforeCents, 700000);
  const socialSecurity = Math.round(socialSecurityWages * 0.062);
  const medicare = Math.round(grossCents * 0.0145);

  // Unemployment tax is 0.6 percent federal and 3.4 percent state.
  const unemployment = Math.round(unemploymentWages * 0.04);
  const incomeTax = Math.round(grossCents * 0.24);
  const taxWithheldCents = incomeTax + socialSecurity + medicare;

  return {
    name: employee.name,
    grossCents,
    taxWithheldCents,
    netPayCents: grossCents - taxWithheldCents,
    employerTaxesCents: socialSecurity + medicare + unemployment,
  };
}

/* The pay dates of a month: the 15th and the last day, moved back to Friday from a weekend. */
function payDatesIn(month: Day): Day[] {
  return [onOrBeforeWeekend(dayInMonth(month, 15)), onOrBeforeWeekend(monthEnd(month))];
}

/**
 * The pay runs from the day after the first day to the last day: the 15th
 * and the last day of every month. Each has a line for every employee hired
 * by then.
 */
export function payRunsBetween(startDay: Day, lastDay: Day): PlanPayRun[] {
  const payRuns: PlanPayRun[] = [];

  for (let month = monthStart(startDay); month <= lastDay; month = addMonths(month, 1)) {
    const year = Number(month.slice(0, 4));
    const monthOfYear = Number(month.slice(5, 7)) - 1;

    payDatesIn(month).forEach((payDate, half) => {
      if (payDate <= startDay || payDate > lastDay) {
        return;
      }

      const lines: PlanPayLine[] = [];

      for (const employee of EMPLOYEES) {
        const hiredOn = addMonths(monthStart(startDay), employee.hiredAfterMonths);

        if (payDate < hiredOn) {
          continue;
        }

        // The pay runs of this year before this one, counted from January
        // or from the first pay run after the employee was hired.
        const runsThisYear = monthOfYear * 2 + half;
        const hiredThisYear = hiredOn.slice(0, 4) === String(year) && employee.hiredAfterMonths > 0;
        const runsBeforeHire = hiredThisYear ? (Number(hiredOn.slice(5, 7)) - 1) * 2 : 0;

        lines.push(payLine(employee, year, runsThisYear - runsBeforeHire));
      }

      const sum = (amount: (line: PlanPayLine) => number): number => {
        return lines.reduce((total, line) => total + amount(line), 0);
      };

      const grossCents = sum((line) => line.grossCents);
      const employerTaxesCents = sum((line) => line.employerTaxesCents);

      payRuns.push({
        payDate,
        lines,
        grossCents,
        netPayCents: sum((line) => line.netPayCents),
        employerTaxesCents,
        totalCents: grossCents + employerTaxesCents,
      });
    });
  }

  return payRuns;
}

/* Collects the rows of one bank account and gives each a key that is stable for the same plan. */
class RowList {
  rows: PlanBankRow[] = [];

  constructor(
    private prefix: string,
    private startDay: Day,
    private lastDay: Day,
  ) {}

  /* Adds a row, unless its day is outside the plan. It returns the row's key, or "" when left out. */
  add(postedOn: Day, description: string, amountCents: number): string {
    if (postedOn <= this.startDay || postedOn > this.lastDay || amountCents === 0) {
      return "";
    }

    const key = `demo_${this.prefix}_${pad(this.rows.length + 1, 5)}`;

    this.rows.push({ key, postedOn, description, amountCents });

    return key;
  }

  /* The sum of the rows before a day. */
  sumBefore(day: Day): number {
    return this.rows.reduce((sum, row) => sum + (row.postedOn < day ? row.amountCents : 0), 0);
  }

  sorted(): PlanBankRow[] {
    return this.rows.toSorted((a, b) => {
      return a.postedOn.localeCompare(b.postedOn) || a.key.localeCompare(b.key);
    });
  }
}

/* The first days of the months from the first day's month to the last day's month. */
function monthsBetween(startDay: Day, lastDay: Day): Day[] {
  const months: Day[] = [];

  for (let month = monthStart(startDay); month <= lastDay; month = addMonths(month, 1)) {
    months.push(month);
  }

  return months;
}

/* A dollar amount in cents between two whole dollar amounts, with odd cents. */
function centsBetween(random: Random, minDollars: number, maxDollars: number): number {
  return random.int(minDollars * 100, maxDollars * 100);
}

/*
 * What the card is charged: hosting on the 3rd, which grows with the
 * customers from about $1,500 to about $7,000 a month, the model API two
 * or three times a month, which grows from about $1,000 to about $6,000,
 * and the software subscriptions, each on its own day and priced by the
 * number of employees.
 */
function addCardCharges(random: Random, card: RowList, months: Day[]): void {
  months.forEach((month, index) => {
    const hosting = Math.round(grownCents(150000, 700000, index) * (0.96 + 0.08 * random.next()));
    const usage = Math.round(grownCents(100000, 600000, index) * (0.85 + 0.3 * random.next()));
    const charges = random.int(2, 3);
    const firstDay = random.int(2, 8);

    card.add(dayInMonth(month, 3), "AMAZON WEB SERVICES AWS.AMAZON.CO WA", -hosting);

    for (let charge = 0; charge < charges; charge++) {
      // The last charge takes what is left, so the month adds up to the usage drawn.
      const share = Math.round(usage / charges);
      const cents = charge === charges - 1 ? usage - share * (charges - 1) : share;

      card.add(dayInMonth(month, firstDay + charge * 9), "ANTHROPIC SAN FRANCISCO CA", -cents);
    }

    for (const subscription of CARD_SUBSCRIPTIONS) {
      const chargedOn = dayInMonth(month, subscription.dayOfMonth);
      const cents = Math.round((subscription.cents * (headcount(index) * 2 - 2)) / 8 / 5) * 5;

      card.add(chargedOn, subscription.description, -cents);
    }
  });
}

/*
 * The bills checking pays: a design contractor, the law firm, the
 * accountants, the yearly insurance and Delaware's franchise tax.
 */
function addOccasionalBills(random: Random, checking: RowList, months: Day[]): void {
  months.forEach((month, index) => {
    const monthOfYear = Number(month.slice(5, 7));
    const contractor = centsBetween(random, 3000, 5000);
    const legal = centsBetween(random, 2000, 5000);
    const accounting = centsBetween(random, 1500, 4000);

    // The contractor works every month until the first hire starts, and once more after.
    if (index < 4 || index === 8) {
      checking.add(dayInMonth(month, 10), "BILL PAY BRIGHTWATER DESIGN STUDIO ON-LINE", -contractor);
    }

    if (index % 4 === 2) {
      checking.add(dayInMonth(month, 18), "BILL PAY HALVORSEN PRICE LLP ON-LINE", -legal);
    }

    if (index % 4 === 0) {
      checking.add(dayInMonth(month, 20), "BILL PAY LARKSPUR TAX ADVISORS ON-LINE", -accounting);
    }

    if (monthOfYear === 2) {
      const premium = `NORTHFIELD MUTUAL INS PREMIUM ${dayStamp(month)}`;

      checking.add(dayInMonth(month, 12), premium, -480000);
    }

    if (monthOfYear === 3) {
      checking.add(dayInMonth(month, 1), "DELAWARE CORP TAX FRANCHISE TAX", -85000);
    }
  });
}

/*
 * The two ADP debits of each pay run: net pay, then taxes. The migration
 * leaves out the debits of the newest pay run it keeps, so one pay run
 * always waits for its bank debit.
 */
function addPayrollDebits(checking: RowList, payRuns: PlanPayRun[]): void {
  for (const payRun of payRuns) {
    const stamp = dayStamp(payRun.payDate);
    const wages = `ACH ADP WAGE PAY ${stamp} 618044471 SAAS INC`;
    const taxes = `ACH ADP TAX ${stamp} 618044471 SAAS INC`;

    checking.add(payRun.payDate, wages, -payRun.netPayCents);
    checking.add(payRun.payDate, taxes, -(payRun.totalCents - payRun.netPayCents));
  }
}

/* What moves between checking and savings on a day, given checking's balance: positive is into checking. */
function sweepCents(checkingCents: number): number {
  if (checkingCents < CHECKING_LOW_CENTS) {
    return Math.ceil((CHECKING_TARGET_CENTS - checkingCents) / TRANSFER_STEP_CENTS) * TRANSFER_STEP_CENTS;
  }

  if (checkingCents > CHECKING_HIGH_CENTS) {
    return -Math.floor((checkingCents - CHECKING_TARGET_CENTS) / TRANSFER_STEP_CENTS) * TRANSFER_STEP_CENTS;
  }

  return 0;
}

/*
 * The rows that move money between the company's own accounts, month by
 * month, because each depends on a balance: checking and savings are
 * evened out on the 2nd, the card is paid in full from checking on the
 * 5th, and savings earns interest on the last day.
 */
function addTransfers(checking: RowList, savings: RowList, card: RowList, months: Day[]): void {
  for (const month of months) {
    const transferOn = dayInMonth(month, 2);
    const payCardOn = dayInMonth(month, 5);
    const interestOn = monthEnd(month);
    const stamp = dayStamp(month);
    const cents = sweepCents(OPENING_CHECKING_CENTS + checking.sumBefore(transferOn));
    const fromSavings = `ONLINE TRANSFER FROM BUSINESS SAVINGS XXXXXX7702 REF #IB0${stamp}S`;
    const toChecking = `ONLINE TRANSFER TO BUSINESS CHECKING XXXXXX4418 REF #IB0${stamp}S`;
    const toSavings = `ONLINE TRANSFER TO BUSINESS SAVINGS XXXXXX7702 REF #IB0${stamp}S`;
    const fromChecking = `ONLINE TRANSFER FROM BUSINESS CHECKING XXXXXX4418 REF #IB0${stamp}S`;

    // The savings row is added only when the checking row was, so the two sides always match.
    if (cents !== 0 && checking.add(transferOn, cents > 0 ? fromSavings : toSavings, cents) !== "") {
      savings.add(transferOn, cents > 0 ? toChecking : fromChecking, -cents);
    }

    // The card's balance at the end of the month before, as a positive amount owed.
    const owedCents = OPENING_CARD_OWED_CENTS - card.sumBefore(month);
    const toCard = `ONLINE TRANSFER TO BUSINESS CARD XXXXXXXXXXXX9036 REF #IB0${stamp}C`;

    if (owedCents > 0 && checking.add(payCardOn, toCard, -owedCents) !== "") {
      card.add(payCardOn, "AUTOMATIC PAYMENT - THANK YOU", owedCents);
    }

    const savingsCents = OPENING_SAVINGS_CENTS + savings.sumBefore(interestOn);

    savings.add(interestOn, "INTEREST PAYMENT", Math.round((savingsCents * SAVINGS_RATE) / 12));
  }
}

/*
 * A checking statement for each month from three before the anchor month
 * to the month before the plan's last. The migration keeps the three
 * months before the month it is applied in, and leaves the newest of them
 * to reconcile.
 */
function checkingStatements(checking: PlanBankAccount, anchorMonth: Day): PlanStatement[] {
  const statements: PlanStatement[] = [];

  for (let month = -3; month < MONTHS_AFTER_ANCHOR; month++) {
    const periodStart = addMonths(anchorMonth, month);
    const periodEnd = monthEnd(periodStart);
    const through = checking.rows.filter((row) => row.postedOn <= periodEnd);
    const movedCents = through.reduce((sum, row) => sum + row.amountCents, 0);

    statements.push({
      account: "checking",
      periodStart,
      periodEnd,
      endingBalanceCents: checking.openingBalanceCents + movedCents,
    });
  }

  return statements;
}

/**
 * The whole history, from FIRST_DAY to LAST_DAY. The opening balances are
 * dated the first day.
 */
export function buildDemoPlan(seed: number = 111): DemoPlan {
  const random = createRandom(seed);
  const startDay = FIRST_DAY;
  const anchorMonth = ANCHOR_MONTH;
  const lastDay = LAST_DAY;
  const months = monthsBetween(startDay, lastDay);
  const timeline = subscriptionTimeline(random, startDay, anchorMonth, lastDay);
  const payouts = weeklyPayouts(timeline.payments, timeline.refunds, startDay, lastDay);
  const payRuns = payRunsBetween(startDay, lastDay);
  const checking = new RowList("chk", startDay, lastDay);
  const savings = new RowList("sav", startDay, lastDay);
  const card = new RowList("card", startDay, lastDay);
  const lists = { checking, savings, card };

  for (const payout of payouts) {
    if (payout.status === PayoutStatus.Paid) {
      const deposit = `STRIPE TRANSFER ST-${payout.key.slice(-4)}K7Q2 SAAS INC`;

      checking.add(payout.arrivalOn, deposit, payout.amountCents);
    }
  }

  addPayrollDebits(checking, payRuns);
  addCardCharges(random, card, months);
  addOccasionalBills(random, checking, months);
  addTransfers(checking, savings, card, months);

  // In the plan the review rows are dated back from the last day. The
  // migration dates each one its daysAgo before the day it is applied.
  const review = REVIEW_ITEMS.map((item) => {
    const key = lists[item.account].add(addDays(lastDay, -item.daysAgo), item.description, item.cents);

    return { key, daysAgo: item.daysAgo };
  });

  const accounts: Record<PlanAccountName, PlanBankAccount> = {
    checking: {
      ledgerAccountCode: "1010",
      openingBalanceCents: OPENING_CHECKING_CENTS,
      rows: checking.sorted(),
    },
    savings: {
      ledgerAccountCode: "1020",
      openingBalanceCents: OPENING_SAVINGS_CENTS,
      rows: savings.sorted(),
    },
    card: {
      ledgerAccountCode: "2010",
      openingBalanceCents: -OPENING_CARD_OWED_CENTS,
      rows: card.sorted(),
    },
  };

  const netAssetsCents = OPENING_CHECKING_CENTS + OPENING_SAVINGS_CENTS - OPENING_CARD_OWED_CENTS;

  return {
    startDay,
    anchorMonth,
    lastDay,
    opening: {
      checkingCents: OPENING_CHECKING_CENTS,
      savingsCents: OPENING_SAVINGS_CENTS,
      cardOwedCents: OPENING_CARD_OWED_CENTS,
      preferredStockCents: PREFERRED_STOCK_CENTS,
      commonStockCents: COMMON_STOCK_CENTS,
      accumulatedLossCents: PREFERRED_STOCK_CENTS + COMMON_STOCK_CENTS - netAssetsCents,
    },
    rules: DEMO_RULES,
    customers: timeline.customers,
    subscriptions: timeline.subscriptions,
    payments: timeline.payments,
    refunds: timeline.refunds,
    payouts,
    payRuns,
    accounts,
    statements: checkingStatements(accounts.checking, anchorMonth),
    review,
    reviewKeys: review.map((row) => row.key),
    demoSubscriptionKey: timeline.demoSubscriptionKey,
  };
}

/** One month of the plan as the income statement will show it, in cents. */
export interface PlanMonth {
  month: string;
  revenueCents: number;
  costCents: number;
  profitCents: number;
}

/**
 * What each month earns and costs, added up from the plan the way the
 * ledger will post it: payments less refunds and interest are revenue, and
 * Stripe's fees, payroll and every bank row that is not a transfer, a
 * payout or a payroll debit are costs. The rows on the review page are
 * left out, because they are not posted. Tests use it to check the story
 * the history tells.
 */
export function monthlyResults(plan: DemoPlan): PlanMonth[] {
  const months = new Map<string, PlanMonth>();
  const review = new Set(plan.reviewKeys);
  const moves = /STRIPE|ONLINE TRANSFER|AUTOMATIC PAYMENT|ACH ADP/;

  function monthOf(day: Day): PlanMonth {
    const key = day.slice(0, 7);
    const found = months.get(key) ?? { month: key, revenueCents: 0, costCents: 0, profitCents: 0 };

    months.set(key, found);

    return found;
  }

  for (const payment of plan.payments) {
    monthOf(payment.paidOn).revenueCents += payment.grossCents;
    monthOf(payment.paidOn).costCents += payment.feeCents;
  }

  for (const refund of plan.refunds) {
    monthOf(refund.refundedOn).revenueCents -= refund.amountCents;
  }

  for (const payRun of plan.payRuns) {
    monthOf(payRun.payDate).costCents += payRun.totalCents;
  }

  for (const account of Object.values(plan.accounts)) {
    for (const row of account.rows) {
      if (review.has(row.key) || moves.test(row.description)) {
        continue;
      }

      if (row.amountCents > 0) {
        monthOf(row.postedOn).revenueCents += row.amountCents;
      }
      else {
        monthOf(row.postedOn).costCents -= row.amountCents;
      }
    }
  }

  const ordered = [...months.values()].toSorted((a, b) => a.month.localeCompare(b.month));

  for (const month of ordered) {
    month.profitCents = month.revenueCents - month.costCents;
  }

  return ordered;
}

/** The subscriptions that count as paying on the last day: active or past due. */
export function payingSubscriptions(plan: DemoPlan): PlanSubscription[] {
  return plan.subscriptions.filter((subscription) => {
    return subscription.status === SubscriptionStatus.Active || subscription.status === SubscriptionStatus.PastDue;
  });
}

/** What a subscription adds to monthly recurring revenue: a yearly price counts a twelfth. */
export function monthlyValueCents(subscription: PlanSubscription): number {
  const cents = priceCents(subscription.tier, subscription.interval) * subscription.quantity;

  return subscription.interval === PriceInterval.Year ? Math.round(cents / 12) : cents;
}

/**
 * What each customer pays a month at the end of a day, by customer key. A
 * subscription counts from its first payment, at the amount of its newest
 * payment, until the day it is canceled. A payment for a year counts a
 * twelfth. A refunded payment does not count.
 */
export function customerRevenueOn(plan: DemoPlan, day: Day): Map<string, number> {
  const refunded = new Set(plan.refunds.map((refund) => refund.paymentKey));
  const newest = new Map<string, PlanPayment>();
  const revenue = new Map<string, number>();

  for (const payment of plan.payments) {
    if (payment.paidOn <= day && !refunded.has(payment.key)) {
      newest.set(payment.subscriptionKey, payment);
    }
  }

  for (const subscription of plan.subscriptions) {
    const payment = newest.get(subscription.key);
    const canceled = subscription.status === SubscriptionStatus.Canceled && (subscription.canceledOn ?? day) <= day;

    if (!payment || canceled) {
      continue;
    }

    const cents = subscription.interval === PriceInterval.Year ? Math.round(payment.grossCents / 12) : payment.grossCents;

    revenue.set(subscription.customerKey, (revenue.get(subscription.customerKey) ?? 0) + cents);
  }

  return revenue;
}

/** Monthly recurring revenue at the end of a day, in cents. */
export function recurringRevenueOn(plan: DemoPlan, day: Day): number {
  return [...customerRevenueOn(plan, day).values()].reduce((sum, cents) => sum + cents, 0);
}

/**
 * Net revenue retention of a month: what the customers who paid on the last
 * day of the month before pay on a day, divided by what they paid then.
 */
export function netRevenueRetention(plan: DemoPlan, startOfMonth: Day, day: Day): number {
  const before = customerRevenueOn(plan, addDays(startOfMonth, -1));
  const after = customerRevenueOn(plan, day);
  let startCents = 0;
  let keptCents = 0;

  for (const [customerKey, cents] of before) {
    startCents += cents;
    keptCents += after.get(customerKey) ?? 0;
  }

  return startCents === 0 ? 0 : keptCents / startCents;
}
