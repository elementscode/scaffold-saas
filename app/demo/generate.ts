/*
 * Generates the migrations that put the demo in a fresh database:
 *
 *   app/migrations/<time>-books-reference-rows.migration.sql
 *     The chart of accounts, the starter rules and the three bank accounts.
 *
 *   app/migrations/<time>-community-reference-rows.migration.sql
 *     The categories of the discussions and the labels of the support
 *     tracker.
 *
 *     Neither has an env option, so every environment gets these rows.
 *
 *   app/migrations/<time>-demo-company.migration.sql
 *     The five demo users with their passwords, the history of SaaS, a
 *     fictional software company, its investor reports, and its
 *     community: the customers who post, the discussions and the issues
 *     of the support tracker. It is tagged env=development, so a deploy
 *     machine skips it.
 *
 * The demo migration holds no date. The demo company is written through
 * the packages' own functions (app/demo/data.ts and app/demo/community.ts)
 * in a fixed reference period, June 2024 through August 2025, so every hook
 * posts to the ledger as live data does. This program then reads the rows back with `elements db dump`
 * and writes each date as SQL that works the real date out from now() when
 * the migration is applied. So a database made on any day has a company
 * whose history ends that day, with no command to run and nothing to
 * regenerate as time passes:
 *
 *   - A row that belongs to a month keeps its month, counted back from
 *     the newest month that is the third of its quarter, and its day of
 *     the month. Month ends stay month ends and quarters stay quarters.
 *   - A pay run is on the 15th or the last day of its month, or the Friday
 *     before when that is a weekend of the real calendar.
 *   - A bank row that waits for review, and every post of the community,
 *     is dated a length of time before the moment the migration is applied.
 *   - The plan covers more days than have passed. The migration loads
 *     every row into tables of its own, takes out what has not happened
 *     yet, gives each subscription, payout, pay run, statement and report
 *     the state it has now, and only then copies the rows into the real
 *     tables, where every constraint and trigger of the packages checks
 *     them.
 *
 * app/demo/seed-dates.ts says how a day is moved, app/demo/seed-sql.ts
 * holds the SQL that takes rows out and sets states, and
 * app/demo/seed-tables.ts says when a row of each table happened.
 *
 * To check the migration against another day, set demo.today in a session
 * and apply the file's SQL in it. The migration then acts as if it were
 * applied at 23:00 UTC of that day:
 *
 *   set demo.today = '2028-02-29';
 *
 * The setting is read in one place, the function demo.moment() the
 * migration creates and drops. Nothing sets it, so a migration the build
 * applies always reads now().
 *
 * To regenerate the demo migration, after a change to the plan or to what
 * a package stores:
 *
 *   1. Delete app/migrations/*-demo-company.migration.sql. The build
 *      rebuilds the development database without the demo rows.
 *   2. Run: elements run app/demo/generate.ts
 *   3. Run: elements db migrate -json
 *
 * The same plan and the same packages give the same file, whatever day
 * this program runs, except for the five password hashes, which are
 * salted. The program resets the development database before it saves the
 * file, and the build then applies the new migration to the empty
 * database. Every row added to the development database by hand is lost,
 * and everyone is signed out.
 *
 * The migrations of installed packages run first and the app's own run
 * last, so the demo migration can insert into every table a package
 * creates. Within the app, migrations run in filename order. The demo's
 * file is named with the time this program runs, or with a time just after
 * the newest package migration when that one is later.
 *
 * Another app migration, app/migrations/*-role-names.migration.sql, inserts
 * the app's role names in every environment, and the demo's users hold
 * those roles. The demo migration is right whether it runs before or after
 * that one: it inserts a role only when no role has its name, and it gives
 * a user a role by the role's name, never by an id written in this file.
 *
 * A reference migration is written only when the database has none of its
 * rows, which is when its file is deleted: the books' when there is no
 * chart of accounts, and the community's when there is no category. To
 * change the chart, delete that file and the demo's and run this program.
 * A deploy machine that has applied a reference migration refuses a
 * changed copy, so once it is deployed leave it as it is and add rows in a
 * new migration.
 */
import "../../setup";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, writeFileSync } from "node:fs";
import { db } from "@elements/app";
import * as bankFeeds from "@elements/bank-feeds";
import * as communityDiscuss from "@elements/community-discuss";
import * as communityIssues from "@elements/community-issues";
import * as auth from "@elements/auth";
import * as ledger from "@elements/accounting-ledger";
import { TransactionStatus } from "@elements/accounting-ledger/models";
import { SendIssueReceivedJob } from "#app/jobs/send-issue-received";
import { SendIssueStatusChangedJob } from "#app/jobs/send-issue-status-changed";
import { SendReplyNotificationJob } from "#app/jobs/send-reply-notification";
import { SendReportPublishedJob } from "#app/jobs/send-report-published";
import { ensureBooks } from "#app/shared/books/seed";
import { ensureCommunity, writeDemoCommunity } from "./community";
import { writeDemoCompany } from "./data";
import { LAST_DAY, buildDemoPlan } from "./plan";
import type { DemoPlan } from "./plan";
import { DRAFT_UPDATE } from "./reports";
import { dayExpression, noonOf } from "./seed-dates";
import { parseDump, plainName, textOf, valueOf } from "./seed-dump";
import type { Dump, DumpTable } from "./seed-dump";
import { ANCHORS, FINISH, NOT_YET, SUBSCRIPTION_STATES, asOfNow } from "./seed-sql";
import { SeedRows, withNumberedIds } from "./seed-tables";
import { DEMO_USERS, ensureDemoUsers } from "./users";

const MIGRATIONS = "app/migrations";
const BOOKS_NAME = "books-reference-rows.migration.sql";
const COMMUNITY_NAME = "community-reference-rows.migration.sql";
const DEMO_NAME = "demo-company.migration.sql";

/* The tables of the two reference migrations. The demo migration leaves them out. */
const BOOKS_TABLES = ["accounting_ledger.accounts", "accounting_ledger.rules", "bank_feeds.accounts"];
const COMMUNITY_TABLES = ["community_discuss.categories", "community_issues.labels"];
const REFERENCE_TABLES = [...BOOKS_TABLES, ...COMMUNITY_TABLES];

/* The schemas the demo fills. */
const DEMO_SCHEMAS = [
  "auth",
  "auth_password",
  "accounting_ledger",
  "billing",
  "bank_feeds",
  "payroll",
  "investor_reports",
  "community_issues",
  "community_discuss",
];

/* The app's own table the demo fills: the demo customer's workspace. */
const DEMO_APP_TABLES = ["public.workspaces"];

/* Tables that record what a person did at the sign-in page, which are not demo rows. */
const LEFT_OUT = ["auth_password.attempts", "auth_password.resets"];

/* A table whose one row its own migration inserts, so the demo migration must not insert it again. */
const WRITTEN_BY_ITS_MIGRATION = ["accounting_ledger.books"];

/* The table the rules are in. The reference migration has the starter rules, and the demo adds its own. */
const RULES_TABLE = "accounting_ledger.rules";

/* The two tables of the journal, which are copied first: a transaction as a draft, its entries, then it is posted. */
const JOURNAL = ["accounting_ledger.transactions", "accounting_ledger.entries"];

/* The order a table's rows are copied in, where it matters: a reply is copied before its answers. */
const COPY_ORDER: Record<string, string> = {
  "community_discuss.replies": "parent_reply_id is not null",
};

/*
 * The roles and the roles each user holds. Another app migration inserts
 * the role names too, so a role is copied only when no role has its name,
 * and a user's role is found by its name.
 */
const ROLES_TABLE = "auth.roles";
const USER_ROLES_TABLE = "auth.user_roles";
const ROLE_ID_COLUMN = "role_id";

/* The sequence the journal's references come from. FINISH sets it from the entries that were kept. */
const JOURNAL_SEQUENCE = "accounting_ledger.transaction_numbers";

/* The moment the community is written as of: the end of the plan's last day. */
const COMMUNITY_END = new Date(`${LAST_DAY}T23:00:00Z`);

/* How many rows one insert statement of the migration holds. */
const ROWS_PER_INSERT = 200;

/*
 * Whether the history this program writes sends email. It is written
 * through the packages' own functions, so the app's hooks run and schedule
 * the job that tells a person of a reply, an issue or a report, as they do
 * for a live post. Nobody is told of the demo's year of posts: with false,
 * every such job is deleted in the transaction that scheduled it. The flag
 * is this program's alone. The app's hooks schedule their jobs always.
 */
const HISTORY_SENDS_EMAIL = false;

/* The jobs of app/jobs that send an email, by the path the queue stores a job under. */
const EMAIL_JOB_PATHS = [
  SendIssueReceivedJob.path,
  SendIssueStatusChangedJob.path,
  SendReplyNotificationJob.path,
  SendReportPublishedJob.path,
];

/* Deletes the email jobs in the queue and returns how many there were. */
function takeOutEmailJobs(): number {
  return db.query<{ id: string }>`
    delete from elements.jobs
    where path = any(${EMAIL_JOB_PATHS}::text[])
    returning id
  `.all().length;
}

/* How many email jobs are in the queue. */
function queuedEmailJobs(): number {
  return db.query<{ count: number }>`
    select count(*)::int as count
    from elements.jobs
    where path = any(${EMAIL_JOB_PATHS}::text[])
  `.firstOrThrow().count;
}

/* The time at the start of a migration's file name as 14 digits, or "" for a name with none. */
function stampOf(fileName: string): string {
  const digits = (/^[0-9-]+/.exec(fileName)?.[0] ?? "").replaceAll("-", "");

  return digits.length === 14 ? digits : "";
}

/* The migration files in a folder, or none when the folder does not exist. */
function migrationsIn(folder: string): string[] {
  if (!existsSync(folder)) {
    return [];
  }

  return readdirSync(folder).filter((name) => name.endsWith(".migration.sql"));
}

/* The newest time on a migration of an installed package. */
function newestPackageStamp(): string {
  const packages = "node_modules/@elements";
  let newest = "";

  for (const name of readdirSync(packages)) {
    const files = [
      ...migrationsIn(`${packages}/${name}/src/migrations`),
      ...migrationsIn(`${packages}/${name}/migrations`),
    ];

    for (const file of files) {
      if (stampOf(file) > newest) {
        newest = stampOf(file);
      }
    }
  }

  return newest;
}

/* A time as the 14 digits of a migration's file name, on this machine's clock. */
function stampAt(time: Date): string {
  const two = (value: number): string => String(value).padStart(2, "0");
  const day = `${time.getFullYear()}${two(time.getMonth() + 1)}${two(time.getDate())}`;

  return `${day}${two(time.getHours())}${two(time.getMinutes())}${two(time.getSeconds())}`;
}

/* The time of a 14 digit stamp. */
function timeOfStamp(stamp: string): Date {
  const part = (from: number, to: number): number => Number(stamp.slice(from, to));

  return new Date(part(0, 4), part(4, 6) - 1, part(6, 8), part(8, 10), part(10, 12), part(12, 14));
}

/*
 * The times for three new migration files, one second apart: now, or one
 * minute after the newest package migration when that is not in the past.
 */
function newStamps(): string[] {
  const afterPackages = new Date(timeOfStamp(newestPackageStamp() || "20000101000000").getTime() + 60000);
  const first = new Date(Math.max(Date.now(), afterPackages.getTime()));

  return [0, 1000, 2000].map((later) => stampAt(new Date(first.getTime() + later)));
}

/* The app's migration file whose name ends with a suffix, or "" when there is none. */
function appMigration(suffix: string): string {
  const name = migrationsIn(MIGRATIONS).find((each) => each.endsWith(suffix));

  return name ? `${MIGRATIONS}/${name}` : "";
}

/* Runs `elements` in the project and returns what it printed. */
function elements(args: string[]): string {
  return execFileSync("elements", args, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
}

/* The rows of some tables, from pg_dump. */
function dump(pgDumpArgs: string[]): Dump {
  return parseDump(elements(["db", "dump", "--", "--data-only", "--column-inserts", ...pgDumpArgs]));
}

function tableArgs(option: string, tables: string[]): string[] {
  return tables.flatMap((table) => [option, table]);
}

function columnList(table: DumpTable, indent: string): string {
  return table.columns.map((column) => `${indent}${column}`).join(",\n");
}

/* Insert statements for the rows of a table, a few hundred rows in each. */
function insertsInto(name: string, table: DumpTable): string[] {
  const statements: string[] = [];

  for (let from = 0; from < table.rows.length; from += ROWS_PER_INSERT) {
    const rows = table.rows.slice(from, from + ROWS_PER_INSERT).map((row) => `  (${row.join(", ")})`);

    statements.push(`insert into ${name} (\n${columnList(table, "  ")}\n) values\n${rows.join(",\n")};`);
  }

  return statements;
}

/* The insert statements of a reference migration: the rows as they are stored, with their dates. */
function referenceRows(tables: string[]): string[] {
  return dump(tableArgs("-t", tables)).tables.flatMap((table) => insertsInto(table.name, table));
}

/* Every id written in some SQL. */
function idsIn(statements: string[]): Set<string> {
  const pattern = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;

  return new Set(statements.flatMap((statement) => [...(statement.match(pattern) ?? [])]));
}

/* The type of every column of the database, by table and column. */
function columnTypes(): Map<string, Map<string, string>> {
  const columns = db.query<{ tableSchema: string; tableName: string; columnName: string; dataType: string }>`
    select
      tableSchema,
      tableName,
      columnName,
      dataType
    from informationSchema.columns
  `.all();

  const types = new Map<string, Map<string, string>>();

  for (const column of columns) {
    const table = `${column.tableSchema}.${column.tableName}`;
    const ofTable = types.get(table) ?? new Map<string, string>();

    ofTable.set(column.columnName, column.dataType);
    types.set(table, ofTable);
  }

  return types;
}

/*
 * The demo's rows as they are stored: every row of the demo's schemas
 * outside the reference tables, the rules the demo added to the starter
 * rules, and the app's own table.
 */
function demoDump(referenceIds: Set<string>): Dump {
  const rules = dump(["-t", RULES_TABLE]);

  const packages = dump([
    ...tableArgs("-n", DEMO_SCHEMAS),
    ...tableArgs("-T", [...REFERENCE_TABLES, ...LEFT_OUT, ...WRITTEN_BY_ITS_MIGRATION]),
  ]);

  const app = dump(tableArgs("-t", DEMO_APP_TABLES));

  const added = rules.tables.map((table) => {
    const rows = table.rows.filter((row) => !referenceIds.has(textOf(valueOf(table, row, "id")) ?? ""));

    return { ...table, rows };
  });

  return {
    tables: [...added, ...packages.tables, ...app.tables],
    sequences: packages.sequences.filter((call) => !call.includes(JOURNAL_SEQUENCE)),
  };
}

/*
 * The journal's transactions as drafts. The ledger refuses a transaction
 * that is inserted as posted, and an entry added to a posted transaction:
 * a transaction is inserted as a draft, its entries are added, and then it
 * is posted, which is when the ledger checks that its entries balance.
 * The dump holds them as they are stored, posted. A draft in the dump is
 * refused, because the migration posts every transaction it copies.
 */
function asDrafts(table: DumpTable): DumpTable {
  const status = table.columns.findIndex((column) => plainName(column) === "status");

  const rows = table.rows.map((row) => {
    if (row[status] !== `'${TransactionStatus.Posted}'`) {
      throw new Error("The demo's journal holds a transaction that is not posted. The migration posts every one.");
    }

    return row.map((value, index) => (index === status ? `'${TransactionStatus.Draft}'` : value));
  });

  return { ...table, rows };
}

/* The name of the table in the schema `demo` that holds a table's rows until they are copied. */
function heldIn(table: DumpTable): string {
  return `demo.${table.name.replace(".", "_")}`;
}

/*
 * A table of the schema `demo` with the columns of a real table and none
 * of its triggers, keys or checks, and the rows of the plan in it.
 */
function holdRows(table: DumpTable): string[] {
  return [
    `create table ${heldIn(table)} (like ${table.name} including generated);`,
    ...insertsInto(heldIn(table), table),
  ];
}

/*
 * Copies the roles a user holds. The id of a role in this file is not the
 * id the role has when another migration inserted its name first, so each
 * row takes the id of the role in auth.roles that has the same name.
 */
function copyUserRoles(table: DumpTable, roles: DumpTable): string {
  const values = table.columns.map((column) => {
    return plainName(column) === ROLE_ID_COLUMN ? "  stored.id" : `  held.${column}`;
  });

  return [
    `insert into ${table.name} (`,
    columnList(table, "  "),
    ")",
    "select",
    values.join(",\n"),
    `from ${heldIn(table)} held`,
    `join ${heldIn(roles)} named on named.id = held.${ROLE_ID_COLUMN}`,
    `join ${roles.name} stored on stored.name = named.name;`,
  ].join("\n");
}

/* Copies the rows that are left of a table into the real table. */
function copyRows(table: DumpTable): string {
  const order = COPY_ORDER[table.name];
  const unlessNamed = table.name === ROLES_TABLE ? "\non conflict (name) do nothing" : "";

  return [
    `insert into ${table.name} (`,
    columnList(table, "  "),
    ")",
    ...(table.overriding ? ["overriding system value"] : []),
    "select",
    columnList(table, "  "),
    `from ${heldIn(table)}${order ? `\norder by ${order}` : ""}${unlessNamed};`,
  ].join("\n");
}

/* Copies a table that is not of the journal. */
function copyOther(table: DumpTable, tables: DumpTable[]): string {
  if (table.name !== USER_ROLES_TABLE) {
    return copyRows(table);
  }

  const roles = tables.find((each) => each.name === ROLES_TABLE);

  if (!roles) {
    throw new Error(`The dump has no rows of ${ROLES_TABLE}.`);
  }

  return copyUserRoles(table, roles);
}

/*
 * Copies every table. The journal goes first and is posted before any
 * other table is copied, because an import can only point at a posted
 * transaction. The other tables follow in the order pg_dump wrote them,
 * which puts a table after the tables it points at.
 */
function copyTables(tables: DumpTable[]): string[] {
  const journal = JOURNAL.map((name) => {
    const table = tables.find((each) => each.name === name);

    if (!table) {
      throw new Error(`The dump has no rows of ${name}.`);
    }

    return table;
  });

  const post = [
    "update accounting_ledger.transactions",
    `set status = '${TransactionStatus.Posted}'`,
    `where status = '${TransactionStatus.Draft}';`,
  ].join("\n");

  const others = tables.filter((table) => !JOURNAL.includes(table.name));

  return [...journal.map(copyRows), post, ...others.map((table) => copyOther(table, tables))];
}

/* Each bank account's opening balance, on the plan's first day, as an update of the row the reference migration inserted. */
function openingBalances(plan: DemoPlan): string[] {
  const stored = bankFeeds.listAccounts();

  return Object.values(plan.accounts).map((account) => {
    const ledgerAccountId = ledger.findAccount(account.ledgerAccountCode).id;
    const bankAccount = stored.find((each) => each.ledgerAccountId === ledgerAccountId);

    if (!bankAccount) {
      throw new Error(`No bank account posts to ledger account ${account.ledgerAccountCode}.`);
    }

    return [
      "update bank_feeds.accounts",
      "set",
      `  opening_balance_cents = ${account.openingBalanceCents},`,
      `  opening_balance_on = ${dayExpression(plan.startDay)}`,
      `where id = '${bankAccount.id}';`,
    ].join("\n");
  });
}

/* How every subscription stood on every day of the plan, as rows of demo.subscription_states. */
function subscriptionStates(plan: DemoPlan): string[] {
  const noon = (day: string | null): string => (day === null ? "NULL" : noonOf(dayExpression(day)));

  const rows = plan.subscriptions.flatMap((subscription) => {
    return subscription.states.map((state, step) => [
      `'${subscription.key}'`,
      String(step),
      noon(state.on),
      `'${state.status}'`,
      String(state.quantity),
      noon(state.currentPeriodEnd),
      noon(state.canceledOn),
      noon(state.endedOn),
    ]);
  });

  const table: DumpTable = {
    name: "demo.subscription_states",
    columns: ["vendor_id", "step", "at_time", "status", "quantity", "period_ends_at", "canceled_at", "ended_at"],
    overriding: false,
    rows,
  };

  return [SUBSCRIPTION_STATES.trim(), ...insertsInto(table.name, table)];
}

function referenceMigration(what: string, from: string, rows: string[]): string {
  const header = [
    `-- The rows ${what}.`,
    `-- Generated by app/demo/generate.ts from ${from}.`,
  ];

  return `${[...header, "", ...rows].join("\n")}\n`;
}

/* The demo migration: the parts app/demo/seed-sql.ts lists, in its order. */
function demoMigration(plan: DemoPlan, tables: DumpTable[], sequences: string[]): string {
  const header = [
    "-- The demo: five demo users and the history of SaaS, a fictional company.",
    "-- Every name, email and amount is invented.",
    "--",
    "-- This file holds no date. Each one is worked out from now() when the",
    "-- migration is applied, so the history ends on that day: demo.day(-3, 15)",
    "-- is the 15th of the month three months before the anchor month, which is",
    "-- the newest month that is the third of its quarter. The rows are loaded",
    "-- into tables of the schema demo, what has not happened yet is taken out,",
    "-- and the rest is copied into the real tables.",
    "--",
    "-- Generated by app/demo/generate.ts. Do not edit it by hand: the top of",
    "-- that file says how it works and how to regenerate it.",
    "/** @migration env=development */",
  ];

  const draftUpdate = `'${DRAFT_UPDATE.replaceAll("'", "''")}'`;

  const parts = [
    ANCHORS.trim(),
    ...openingBalances(plan),
    ...tables.flatMap(holdRows),
    ...subscriptionStates(plan),
    NOT_YET.trim(),
    asOfNow(draftUpdate).trim(),
    ...copyTables(tables),
    ...sequences,
    FINISH.trim(),
  ];

  return `${[...header, "", ...parts].join("\n\n")}\n`;
}

async function main(): Promise<void> {
  // A stored time from here on was set by the database while this program
  // ran, and is not a time of the plan.
  const beganAt = new Date(Date.now() - 5000);
  const hadChart = ledger.listAccounts().length > 0;
  const hadCategories = communityDiscuss.listCategories(true).length > 0;
  const hasEntries = ledger.accountBalances().some((balance) => balance.entries > 0);
  const hasDemoUser = DEMO_USERS.some((demo) => auth.findUserByEmail(demo.email));

  if (hasEntries || hasDemoUser || appMigration(DEMO_NAME) !== "") {
    throw new Error(
      `The database already has demo rows. Delete ${MIGRATIONS}/*-${DEMO_NAME}, let the build finish, and run this again.`,
    );
  }

  if (communityIssues.countIssues({}, { userId: null, staff: true }).open > 0) {
    throw new Error("The support tracker already has issues. Rebuild the development database and run this again.");
  }

  ensureBooks();
  ensureCommunity();

  const books = referenceRows(BOOKS_TABLES);
  const community = referenceRows(COMMUNITY_TABLES);
  const referenceIds = idsIn([...books, ...community]);
  const plan = buildDemoPlan();

  // The history is one database transaction. A job a hook schedules joins
  // it, so the email jobs are taken out before any worker can see one.
  await db.tx(async () => {
    ensureDemoUsers();

    await writeDemoCompany(plan);
    writeDemoCommunity(COMMUNITY_END);

    if (!HISTORY_SENDS_EMAIL) {
      console.log(`took ${takeOutEmailJobs()} email jobs out of the history`);
    }
  });

  if (!HISTORY_SENDS_EMAIL && queuedEmailJobs() > 0) {
    throw new Error("The history left an email job in the queue. Reset the development database and run this again.");
  }

  const dumped = demoDump(referenceIds);

  const seed = new SeedRows(withNumberedIds(dumped.tables, referenceIds), {
    types: columnTypes(),
    beganAt,
    communityEnd: COMMUNITY_END,
    reviewDaysAgo: new Map(plan.review.map((row) => [row.key, row.daysAgo])),
  });

  const tables = seed.tables().map((table) => (table.name === JOURNAL[0] ? asDrafts(table) : table));
  const demo = demoMigration(plan, tables, dumped.sequences);
  const [booksStamp, communityStamp, demoStamp] = newStamps();

  // The rows are in the database now, and a migration that inserts them
  // again would fail. The database is emptied first, and the build applies
  // the files below to it.
  elements(["db", "reset", "-force", "-json"]);

  if (!hadChart) {
    const booksFile = `${MIGRATIONS}/${booksStamp}-${BOOKS_NAME}`;
    const what = "the books start with in every environment: the chart of accounts, the starter rules and the bank accounts";

    writeFileSync(booksFile, referenceMigration(what, "app/shared/books/chart.ts", books));
    console.log(`wrote ${booksFile}`);
  }

  if (!hadCategories) {
    const communityFile = `${MIGRATIONS}/${communityStamp}-${COMMUNITY_NAME}`;
    const what = "the community starts with in every environment: the categories and the labels of the support tracker";

    writeFileSync(communityFile, referenceMigration(what, "app/demo/community-content.ts", community));
    console.log(`wrote ${communityFile}`);
  }

  const demoFile = `${MIGRATIONS}/${demoStamp}-${DEMO_NAME}`;

  writeFileSync(demoFile, demo);
  console.log(`wrote ${demoFile}`);
  console.log(`${plan.customers.length} customers, ${plan.payments.length} payments`);
  process.exit(0);
}

main();
