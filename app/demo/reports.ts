import * as auth from "@elements/auth";
import * as investorReports from "@elements/investor-reports";
import { HolderKind, ShareClassKind, lastDayOfQuarter, quarterBefore } from "@elements/investor-reports/models";
import type { FinancialStatements, Quarter, ReportNumbers } from "@elements/investor-reports/models";
import { reportNumbers } from "#app/shared/investors/numbers";
import { reportStatements } from "#app/shared/investors/statements";
import { DEMO_INVESTOR_EMAIL } from "./users";

/*
 * The demo's cap table and investor reports.
 *
 * The cap table agrees with the books. The opening entry of
 * app/demo/plan.ts credits Common Stock with $20,000 and Preferred Stock
 * with $1,500,000, and the holdings below were issued for exactly those
 * amounts: 8,000,000 common shares at $0.0025 and 2,000,000 seed
 * preferred shares at $0.75. The option pool was issued for no money, so
 * it has no price and no entry in the books. app/demo/data.test.ts checks
 * the two totals against the plan.
 *
 * The reports are the five quarters the plan's reference period covers in
 * full or in part after its first month: Q3 2024 through Q3 2025. Four are
 * published, each on the 16th of the month after its quarter, and the
 * last is a draft. The migration moves the quarters to the real calendar
 * with every other day of the plan, and a report whose publishing day has
 * not come when the migration is applied is the draft instead (see
 * app/demo/seed-sql.ts).
 *
 * The figures of a report are not written here. Publishing a report takes
 * its statements and numbers from the books as they stood on the last day
 * of its quarter, and its cap table from the holdings below. The update of
 * a report is written from those same figures by updateOf, so each amount
 * in an update is the amount its report shows, whatever app/demo/plan.ts
 * makes the company's numbers.
 */

/** One share class of the demo and the price its shares were issued at, in millionths of a dollar. */
interface DemoClass {
  name: string;
  kind: ShareClassKind;
  issuedOn: string | null;
  pricePerShareMicros: number | null;
}

/* The founders' stock was issued two years before the plan's first day, and the seed round five months before it. */
const COMMON: DemoClass = {
  name: "Common",
  kind: ShareClassKind.Common,
  issuedOn: "2022-03-04",
  pricePerShareMicros: 2500,
};

const SEED: DemoClass = {
  name: "Seed Preferred",
  kind: ShareClassKind.Preferred,
  issuedOn: "2024-01-16",
  pricePerShareMicros: 750000,
};

const POOL: DemoClass = {
  name: "Option Pool",
  kind: ShareClassKind.OptionPool,
  issuedOn: null,
  pricePerShareMicros: null,
};

/** One holder of the demo's cap table with what they hold. */
export interface DemoHolding {
  holder: string;
  kind: HolderKind;
  shareClass: DemoClass;
  shares: number;

  /** The email of the demo user who signs in as this holder, or "". */
  userEmail: string;
}

/*
 * Two founders hold the common stock. The seed round was led by Fernhollow
 * Capital, the fund of the demo investor, with a second fund and one
 * angel. Two employees hold options, and the rest of the pool is not
 * granted. Fully diluted there are 11,000,000 shares.
 */
export const DEMO_HOLDINGS: DemoHolding[] = [
  { holder: "Maren Calloway", kind: HolderKind.Founder, shareClass: COMMON, shares: 5000000, userEmail: "" },
  { holder: "Jonas Brandt", kind: HolderKind.Founder, shareClass: COMMON, shares: 3000000, userEmail: "" },
  { holder: "Fernhollow Capital", kind: HolderKind.Investor, shareClass: SEED, shares: 1200000, userEmail: DEMO_INVESTOR_EMAIL },
  { holder: "Larch Street Ventures", kind: HolderKind.Investor, shareClass: SEED, shares: 600000, userEmail: "" },
  { holder: "Odile Marchetti", kind: HolderKind.Investor, shareClass: SEED, shares: 200000, userEmail: "" },
  { holder: "Theo Lindqvist", kind: HolderKind.Employee, shareClass: POOL, shares: 150000, userEmail: "" },
  { holder: "Priya Raman", kind: HolderKind.Employee, shareClass: POOL, shares: 100000, userEmail: "" },
  { holder: "Unissued Options", kind: HolderKind.Pool, shareClass: POOL, shares: 750000, userEmail: "" },
];

/** What the holdings of a kind of share class were issued for, in whole cents. */
export function issuedForCents(kind: ShareClassKind): number {
  let micros = 0;

  for (const holding of DEMO_HOLDINGS) {
    if (holding.shareClass.kind === kind && holding.shareClass.pricePerShareMicros !== null) {
      micros += holding.shares * holding.shareClass.pricePerShareMicros;
    }
  }

  // A millionth of a dollar is a ten-thousandth of a cent.
  return micros / 10000;
}

/** One demo report: its quarter, what the founder asks for, and whether it is published. */
interface DemoReport {
  quarter: Quarter;

  /** False for the report that stays a draft. */
  published: boolean;

  /** The last part of the update: what the founder asks the investors for. */
  asks: string;
}

const DEMO_REPORTS: DemoReport[] = [
  {
    quarter: { year: 2024, quarter: 3 },
    published: true,
    asks: "Introductions to owners of machine shops that quote more than 20 jobs a month.",
  },
  {
    quarter: { year: 2024, quarter: 4 },
    published: true,
    asks: "Introductions to trade associations for machine shops. We want to speak at two of their events.",
  },
  {
    quarter: { year: 2025, quarter: 1 },
    published: true,
    asks: "Introductions to machine shops with more than one location.",
  },
  {
    quarter: { year: 2025, quarter: 2 },
    published: true,
    asks: "We do not need to raise money this year. A senior support hire is next, and referrals would help.",
  },
  {
    quarter: { year: 2025, quarter: 3 },
    published: false,
    asks: "",
  },
];

/**
 * The update of the report that is still a draft. It names no month and no
 * amount, because the draft is whichever quarter is not yet published on
 * the day the migration is applied.
 */
export const DRAFT_UPDATE = [
  "## Highlights",
  "",
  "- Recurring revenue kept growing through the quarter.",
  "",
  "The figures on this page are the books as they stand today. They are final when the quarter ends.",
].join("\n");

/* The time a quarter's report is published: 16:00 UTC on the 16th of the month after it. */
function publishedAt(quarter: Quarter): Date {
  const last = lastDayOfQuarter(quarter);
  const year = Number(last.slice(0, 4));
  const month = Number(last.slice(5, 7));

  return new Date(Date.UTC(year, month, 16, 16));
}

/* Whole dollars with thousands separators: 1794000 cents is "$17,940". */
function dollars(cents: number): string {
  return `$${Math.round(Math.abs(cents) / 100).toLocaleString("en-US")}`;
}

/* A fraction as a percentage: 0.4178 is "42%", and with one decimal 0.0068 is "0.7%". */
function percent(rate: number, decimals: number = 0): string {
  return `${(rate * 100).toFixed(decimals)}%`;
}

/*
 * The name of the last month of a quarter, as a mark the migration turns
 * into the name of the real month: {{month:2025-03}} becomes "March" when
 * the quarter lands on a first quarter (see textExpression in
 * app/demo/seed-dates.ts).
 */
function lastMonthOf(quarter: Quarter): string {
  return `{{month:${lastDayOfQuarter(quarter).slice(0, 7)}}}`;
}

/** The figures an update is written from: a quarter's headline numbers and its statements. */
interface QuarterFigures {
  quarter: Quarter;
  numbers: ReportNumbers;
  statements: FinancialStatements;
}

function figuresOf(quarter: Quarter): QuarterFigures {
  return { quarter, numbers: reportNumbers(quarter), statements: reportStatements(quarter) };
}

/* What went well: recurring revenue, customers, and profit or revenue. */
function highlights(now: QuarterFigures, before: QuarterFigures): string[] {
  const numbers = now.numbers;
  const income = now.statements.income.current;
  const month = lastMonthOf(now.quarter);
  const growth = numbers.mrrGrowthRate;
  const grew = growth === null ? "" : `, up ${percent(growth)} from ${lastMonthOf(before.quarter)}`;

  const lines = [
    `- Monthly recurring revenue ended ${month} at ${dollars(numbers.mrrCents)}${grew}.`,
    `- Paying customers went from ${before.numbers.payingCustomers} to ${numbers.payingCustomers}.`,
  ];

  if (income.netIncomeCents >= 0) {
    const revenue = dollars(income.totalRevenueCents);

    lines.push(`- The quarter made a profit: net income of ${dollars(income.netIncomeCents)} on revenue of ${revenue}.`);
  }
  else {
    const profit = dollars(income.grossProfitCents);

    lines.push(`- Revenue for the quarter was ${dollars(income.totalRevenueCents)}, with a gross profit of ${profit}.`);
  }

  if (numbers.netBurnCents !== null && numbers.netBurnCents < 0) {
    lines.push(`- We are not burning cash. It grew by an average of ${dollars(numbers.netBurnCents)} a month.`);
  }

  if (numbers.customerChurnRate === 0) {
    lines.push("- No paying customer left during the quarter.");
  }

  return lines;
}

/* What did not go well: a loss, cash burned, churn, and costs that rose. */
function lowlights(now: QuarterFigures, before: QuarterFigures): string[] {
  const numbers = now.numbers;
  const income = now.statements.income.current;
  const spent = income.totalCostOfSalesCents + income.totalOperatingExpensesCents;
  const expenses = income.totalOperatingExpensesCents;
  const expensesBefore = before.statements.income.current.totalOperatingExpensesCents;
  const lines: string[] = [];

  if (income.netIncomeCents < 0 && spent > 0) {
    const covered = percent(income.totalRevenueCents / spent);

    lines.push(`- The net loss was ${dollars(income.netIncomeCents)}. Revenue covers ${covered} of what we spend.`);
  }

  if (numbers.netBurnCents !== null && numbers.netBurnCents > 0) {
    lines.push(`- Cash fell by an average of ${dollars(numbers.netBurnCents)} a month.`);
  }

  if (numbers.customerChurnRate !== null && numbers.customerChurnRate > 0) {
    lines.push(`- ${percent(numbers.customerChurnRate, 1)} of paying customers left in an average month.`);
  }

  // The quarter before is compared only when the books hold all of it,
  // which is when the report's own statement compares with it.
  const comparable = now.statements.income.comparison?.label === before.statements.income.current.label;

  if (comparable && expenses > expensesBefore) {
    lines.push(`- Operating expenses rose to ${dollars(expenses)} from ${dollars(expensesBefore)} the quarter before.`);
  }

  return lines.length > 0 ? lines : ["- None this quarter."];
}

/**
 * The update of a published report, as Markdown, written from the
 * quarter's own figures and those of the quarter before it.
 */
function updateOf(report: DemoReport): string {
  const now = figuresOf(report.quarter);
  const before = figuresOf(quarterBefore(report.quarter));

  return [
    "## Highlights",
    "",
    ...highlights(now, before),
    "",
    "## Lowlights",
    "",
    ...lowlights(now, before),
    "",
    "## Asks",
    "",
    report.asks,
  ].join("\n");
}

/* The id of the demo user with an email, or null for no email. */
function userIdOf(email: string): string | null {
  if (email === "") {
    return null;
  }

  const user = auth.findUserByEmail(email);

  if (!user) {
    throw new Error(`The demo has no user with the email ${email}.`);
  }

  return user.id;
}

/**
 * Writes the demo's cap table through the package's own functions: the
 * three share classes, each holder, and one holding for each. The demo
 * investor is linked to her fund. It expects the demo users to be written
 * already.
 *
 * @server
 */
export function writeDemoCapTable(): void {
  const classIds = new Map<string, string>();

  for (const each of [COMMON, SEED, POOL]) {
    classIds.set(each.name, investorReports.addShareClass({ name: each.name, kind: each.kind }).id);
  }

  for (const holding of DEMO_HOLDINGS) {
    const holder = investorReports.addHolder({
      name: holding.holder,
      kind: holding.kind,
      userId: userIdOf(holding.userEmail),
    });

    investorReports.saveHolding({
      holderId: holder.id,
      shareClassId: classIds.get(holding.shareClass.name) ?? "",
      shares: holding.shares,
      issuedOn: holding.shareClass.issuedOn,
      pricePerShareMicros: holding.shareClass.pricePerShareMicros,
    });
  }
}

/**
 * Writes the demo's investor reports through the package's own functions:
 * each is drafted, its update is saved, and all but the last are
 * published, which stores their quarter's statements and numbers and the
 * cap table. It expects the demo company's books, billing history and cap
 * table to be written already.
 *
 * @server
 */
export async function writeDemoReports(): Promise<void> {
  for (const demo of DEMO_REPORTS) {
    const report = investorReports.draftReport(demo.quarter);

    investorReports.saveUpdate(report.id, demo.published ? updateOf(demo) : DRAFT_UPDATE);

    if (demo.published) {
      await investorReports.publishReport(report.id, publishedAt(demo.quarter));
    }
  }
}
