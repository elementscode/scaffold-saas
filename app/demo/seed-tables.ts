import { FIRST_DAY } from "./plan";
import {
  BY_MONTH,
  BY_PAYDAY,
  dayExpression,
  dayIn,
  noonOf,
  quarterNumberExpression,
  quarterYearExpression,
  snapshotExpression,
  textExpression,
  timeIn,
} from "./seed-dates";
import type { Calendar } from "./seed-dates";
import { plainName, textOf, valueOf } from "./seed-dump";
import type { DumpTable } from "./seed-dump";

/*
 * Turns the rows the generator dumped into the rows of the demo
 * migration: every date becomes SQL that works the real date out when the
 * migration is applied (app/demo/seed-dates.ts), and every id becomes one
 * that is the same on every run of the generator.
 *
 * A dumped row has two kinds of time. A time of the plan, such as when a
 * payment was made, is moved to the real calendar. A time the database
 * set while the generator ran, such as createdAt, says nothing about the
 * demo: the migration gives it the row's own time instead, which OWN_TIME
 * names for each table.
 */

/** What says when a row of a table happened. */
type OwnTime =
  /* One of its columns, a day or a time. */
  | { column: string }

  /* The row another column points at, in another table. */
  | { parent: string; table: string }

  /* The plan's first day, for a row that was there from the start. */
  | "start";

/*
 * Every table the demo fills. The generator stops at a dumped table that
 * is not here, so a table a package adds is given its own time before its
 * rows are written.
 */
const OWN_TIME: Record<string, OwnTime> = {
  "accounting_ledger.rules": "start",
  "accounting_ledger.transactions": { column: "posted_on" },
  "accounting_ledger.entries": { parent: "transaction_id", table: "accounting_ledger.transactions" },
  "accounting_ledger.imports": { column: "posted_on" },
  "auth.users": "start",
  "auth.roles": "start",
  "auth.user_roles": "start",
  "auth_password.passwords": "start",
  "bank_feeds.transactions": { column: "posted_on" },
  "bank_feeds.statements": { column: "period_ends_on" },
  "billing.products": "start",
  "billing.product_features": "start",
  "billing.prices": "start",
  "billing.customers": "start",
  "billing.subscriptions": { column: "started_at" },
  "billing.subscription_changes": { column: "occurred_at" },
  "billing.payments": { column: "occurred_at" },
  "billing.refunds": { column: "occurred_at" },
  "billing.payouts": { column: "occurred_at" },
  "payroll.pay_runs": { column: "paid_on" },
  "payroll.pay_run_lines": { parent: "pay_run_id", table: "payroll.pay_runs" },
  "payroll.pay_run_withdrawals": { parent: "pay_run_id", table: "payroll.pay_runs" },
  "payroll.debits": { column: "posted_on" },
  "public.workspaces": "start",
  "investor_reports.share_classes": "start",
  "investor_reports.holders": "start",
  "investor_reports.holdings": "start",
  "investor_reports.reports": { column: "published_at" },
  "community_discuss.threads": { column: "created_at" },
  "community_discuss.replies": { column: "created_at" },
  "community_discuss.reactions": { parent: "thread_id", table: "community_discuss.threads" },
  "community_discuss.reference_notices": { parent: "thread_id", table: "community_discuss.threads" },
  "community_discuss.subscriptions": { parent: "thread_id", table: "community_discuss.threads" },
  "community_issues.issues": { column: "created_at" },
  "community_issues.comments": { column: "created_at" },
  "community_issues.events": { column: "created_at" },
  "community_issues.issue_labels": { parent: "issue_id", table: "community_issues.issues" },
};

/* The sources of the journal entries app/demo/seed-sql.ts knows how to keep or take out. */
const LEDGER_SOURCES = ["demo", "bank", "billing.payment", "billing.refund", "billing.payout", "payroll.payRun"];

/** What the generator knows besides the rows. */
export interface SeedFacts {
  /** The type of each column: types.get("billing.payments")?.get("occurred_at") is "timestamp with time zone". */
  types: Map<string, Map<string, string>>;

  /** When the generator began. A stored time at or after it was set by the database, not by the plan. */
  beganAt: Date;

  /** The moment the community was written as of. */
  communityEnd: Date;

  /** How many days before the migration is applied each review row is dated, by the bank row's fingerprint. */
  reviewDaysAgo: Map<string, number>;
}

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;

/**
 * The same tables with every id of a demo row replaced by a numbered one,
 * wherever it is written: in its own row, in a row that points at it, and
 * inside a stored document. The database gives a row a random id, so
 * without this each run of the generator would write another migration.
 * Ids are numbered table by table in the order of the rows, which is the
 * order they were written, so they still sort oldest first.
 */
export function withNumberedIds(tables: DumpTable[], referenceIds: Set<string>): DumpTable[] {
  const numbered = new Map<string, string>();

  for (const table of tables) {
    if (!table.columns.includes("id")) {
      continue;
    }

    for (const row of table.rows) {
      const id = textOf(valueOf(table, row, "id")) ?? "";

      if (!referenceIds.has(id)) {
        const number = (numbered.size + 1).toString(16).padStart(12, "0");

        numbered.set(id, `00000000-0000-7000-8000-${number}`);
      }
    }
  }

  return tables.map((table) => {
    const rows = table.rows.map((row) => {
      return row.map((value) => value.replace(UUID, (id) => numbered.get(id) ?? id));
    });

    return { ...table, rows };
  });
}

/* A stored time, "2025-06-13 12:00:00+00" as pg_dump writes it, as a Date. */
function timeOf(stored: string): Date {
  const iso = stored.replace(" ", "T").replace(/([+-]\d{2})$/, "$1:00");
  const time = new Date(iso);

  if (Number.isNaN(time.getTime())) {
    throw new Error(`The dump has a time this program cannot read: ${stored}`);
  }

  return time;
}

/** Turns the dumped tables into the tables of the migration. */
export class SeedRows {
  private byName = new Map<string, DumpTable>();
  private byId = new Map<string, Map<string, string[]>>();
  private ownTimes = new Map<string[], string>();

  constructor(
    tables: DumpTable[],
    private facts: SeedFacts,
  ) {
    for (const table of tables) {
      if (!(table.name in OWN_TIME)) {
        throw new Error(`The demo fills ${table.name}, which app/demo/seed-tables.ts does not know. Add it to OWN_TIME.`);
      }

      this.byName.set(table.name, table);

      if (table.columns.includes("id")) {
        const rows = table.rows.map((row): [string, string[]] => [textOf(valueOf(table, row, "id")) ?? "", row]);

        this.byId.set(table.name, new Map(rows));
      }
    }
  }

  /* The row of a table with an id, which must exist. */
  private find(tableName: string, id: string | null): { table: DumpTable; row: string[] } {
    const table = this.byName.get(tableName);
    const row = this.byId.get(tableName)?.get(id ?? "");

    if (!table || !row) {
      throw new Error(`The dump has no row of ${tableName} with the id ${id}.`);
    }

    return { table, row };
  }

  private text(table: DumpTable, row: string[], column: string): string {
    return textOf(valueOf(table, row, column)) ?? "";
  }

  /* True for a stored time the database set while the generator ran. */
  private wasSetNow(stored: string): boolean {
    return timeOf(stored).getTime() >= this.facts.beganAt.getTime();
  }

  /*
   * The calendar unit a row's days are moved by. A journal entry and an
   * import follow the record they were posted from, so a pay run, its
   * journal entry, its bank debits and their journal entries all move to
   * the same pay date.
   */
  private calendarOf(table: DumpTable, row: string[]): Calendar {
    if (table.name.startsWith("community_")) {
      return { unit: "ago", end: this.facts.communityEnd };
    }

    if (table.name === "payroll.pay_runs" || table.name === "payroll.debits") {
      return BY_PAYDAY;
    }

    if (table.name === "bank_feeds.transactions") {
      const daysAgo = this.facts.reviewDaysAgo.get(this.text(table, row, "fingerprint"));

      if (daysAgo !== undefined) {
        return { unit: "review", daysAgo };
      }

      return this.text(table, row, "description").includes("ACH ADP") ? BY_PAYDAY : BY_MONTH;
    }

    if (table.name === "accounting_ledger.imports" || table.name === "accounting_ledger.transactions") {
      const source = this.text(table, row, "source");

      if (!LEDGER_SOURCES.includes(source)) {
        throw new Error(`The demo has a journal entry from "${source}", which app/demo/seed-sql.ts does not keep.`);
      }

      if (source === "bank") {
        const bank = this.find("bank_feeds.transactions", this.text(table, row, "source_id"));

        return this.calendarOf(bank.table, bank.row);
      }

      return source === "payroll.payRun" ? BY_PAYDAY : BY_MONTH;
    }

    return BY_MONTH;
  }

  /* When a row happened, as SQL that gives a time. */
  private ownTimeOf(table: DumpTable, row: string[]): string {
    const known = this.ownTimes.get(row);

    if (known !== undefined) {
      return known;
    }

    const time = this.findOwnTime(table, row);

    this.ownTimes.set(row, time);

    return time;
  }

  private findOwnTime(table: DumpTable, row: string[]): string {
    const own = OWN_TIME[table.name];

    if (own === "start") {
      return noonOf(dayExpression(FIRST_DAY));
    }

    if ("parent" in own) {
      const parent = this.find(own.table, this.text(table, row, own.parent));

      return this.ownTimeOf(parent.table, parent.row);
    }

    const stored = textOf(valueOf(table, row, own.column));
    const calendar = this.calendarOf(table, row);

    // A draft report has no publishing time: it is being written now.
    if (stored === null) {
      return "demo.moment()";
    }

    if (this.facts.types.get(table.name)?.get(own.column) === "date") {
      return noonOf(dayIn(calendar, stored));
    }

    if (this.wasSetNow(stored)) {
      throw new Error(`${table.name}.${own.column} is the time the generator ran, not when the row happened.`);
    }

    return timeIn(calendar, timeOf(stored));
  }

  /* One value of a row as the migration writes it. */
  private converted(table: DumpTable, row: string[], column: string, value: string): string {
    const type = this.facts.types.get(table.name)?.get(column);
    const stored = textOf(value);

    if (type === undefined) {
      throw new Error(`The database has no column ${table.name}.${column}.`);
    }

    if (stored === null) {
      return value;
    }

    if (type === "date") {
      return dayIn(this.calendarOf(table, row), stored);
    }

    if (type === "timestamp with time zone") {
      const calendar = this.calendarOf(table, row);

      return this.wasSetNow(stored) ? this.ownTimeOf(table, row) : timeIn(calendar, timeOf(stored));
    }

    if (table.name === "investor_reports.reports") {
      return this.convertedOfReport(table, row, column, value);
    }

    return value.startsWith("'") ? textExpression(value, this.calendarOf(table, row)) : value;
  }

  /* A report's quarter, its stored copy and its update name days, and each is written as SQL. */
  private convertedOfReport(table: DumpTable, row: string[], column: string, value: string): string {
    const year = Number(valueOf(table, row, "year"));
    const quarter = Number(valueOf(table, row, "quarter"));

    if (column === "year") {
      return quarterYearExpression(year, quarter);
    }

    if (column === "quarter") {
      return quarterNumberExpression(year, quarter);
    }

    if (column === "snapshot") {
      return snapshotExpression(value);
    }

    return value.startsWith("'") ? textExpression(value, BY_MONTH) : value;
  }

  /** Every table with its rows as the migration writes them, in the order they were given. */
  tables(): DumpTable[] {
    return [...this.byName.values()].map((table) => {
      const rows = table.rows.map((row) => {
        return row.map((value, index) => this.converted(table, row, plainName(table.columns[index]), value));
      });

      return { ...table, rows };
    });
  }
}
