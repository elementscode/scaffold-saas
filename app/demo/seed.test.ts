import { test, equal } from "@elements/app";
import {
  BY_MONTH,
  BY_PAYDAY,
  agoExpression,
  dayExpression,
  dayIn,
  noonOf,
  paydayExpression,
  quarterNumberExpression,
  quarterYearExpression,
  snapshotExpression,
  textExpression,
  timeExpression,
} from "./seed-dates";
import { parseDump, textOf, valueOf } from "./seed-dump";
import { SeedRows, withNumberedIds } from "./seed-tables";

/*
 * How the generator turns dumped rows into the SQL of the demo migration.
 * These check the text it writes. What that SQL does on a given day is
 * checked against the database when the migration is generated.
 */

const DUMP = [
  "--",
  "-- Data for Name: payments; Type: TABLE DATA; Schema: billing; Owner: -",
  "--",
  "SET search_path = '';",
  "INSERT INTO billing.payments (id, created_at, occurred_at, description) VALUES",
  "\t('11111111-1111-7111-8111-111111111111', '2026-12-23 20:00:00+00', '2025-06-30 12:00:00+00', 'It''s paid;",
  "",
  "-- kept'),",
  "\t('22222222-2222-7222-8222-222222222222', '2026-12-23 20:00:00+00', '2025-03-09 12:00:00+00', NULL);",
  "INSERT INTO community_issues.issues (id, number, \"position\") OVERRIDING SYSTEM VALUE VALUES",
  "\t('33333333-3333-7333-8333-333333333333', 7, -2);",
  "SELECT pg_catalog.setval('community_issues.issues_number_seq', 7, true);",
].join("\n");

test("demo seed", () => {
  test("a day keeps its month counted from the anchor month, and a month end stays a month end", () => {
    equal(dayExpression("2025-06-15"), "demo.day(0, 15)");
    equal(dayExpression("2025-03-09"), "demo.day(-3, 9)");
    equal(dayExpression("2024-06-01"), "demo.day(-12, 1)");
    equal(dayExpression("2025-08-31"), "demo.day(2, 31)");
    equal(dayExpression("2025-02-28"), "demo.day(-4, 31)");
    equal(dayExpression("2025-06-30"), "demo.day(0, 31)");
    equal(dayExpression("2026-07-04"), "demo.day(13, 4)");
  });

  test("a pay date is the 15th or the last day, whatever day the plan moved it to", () => {
    equal(paydayExpression("2025-06-13"), "demo.payday(0, 15)");
    equal(paydayExpression("2025-05-30"), "demo.payday(-1, 31)");
    equal(dayIn(BY_PAYDAY, "2025-08-29"), "demo.payday(2, 31)");
    equal(dayIn({ unit: "review", daysAgo: 4 }, "2025-08-27"), "demo.days_ago(4)");
  });

  test("a time keeps its time of day in UTC, and noon has a short form", () => {
    equal(timeExpression(new Date("2025-06-30T12:00:00Z")), "demo.noon(0, 31)");
    equal(timeExpression(new Date("2025-04-16T16:00:00Z")), "demo.day_at(-2, 16, '16:00:00')");
    equal(noonOf("demo.payday(0, 15)"), "demo.noon_of(demo.payday(0, 15))");
  });

  test("a post is dated a length of time before the moment the migration is applied", () => {
    const end = new Date("2025-08-31T23:00:00Z");

    equal(agoExpression(new Date("2025-08-29T11:00:00Z"), end), "demo.ago('2 days 12:00:00')");
    equal(agoExpression(end, end), "demo.ago('0 days 00:00:00')");
  });

  test("a mark inside a text becomes SQL, and a text with no mark stays as it is", () => {
    equal(textExpression("'CHECK # 1042'", BY_MONTH), "'CHECK # 1042'");

    equal(
      textExpression("'ACH ADP TAX {{yymmdd:2025-06-13}} SAAS'", BY_PAYDAY),
      "('ACH ADP TAX ' || demo.yymmdd(demo.payday(0, 15)) || ' SAAS')",
    );

    equal(
      textExpression("'ended {{month:2025-03}} at $1'", BY_MONTH),
      "('ended ' || demo.month_name(-3) || ' at $1')",
    );
  });

  test("a report's quarter and the days in its stored copy become SQL", () => {
    equal(quarterYearExpression(2025, 1), "demo.year(-3)");
    equal(quarterNumberExpression(2024, 4), "demo.quarter(-6)");

    equal(
      snapshotExpression("'{\"asOf\": \"2025-03-31\", \"label\": \"Q1 2025\", \"detail\": \"Cash runs out on Nov 15, 2026\"}'"),
      [
        "('{\"asOf\": \"' || demo.iso(-3, 31) || '\", \"label\": \"' || demo.quarter_label(-3)",
        " || '\", \"detail\": \"Cash runs out on ' || demo.medium_day(17, 15) || '\"}')::jsonb",
      ].join(""),
    );
  });

  test("a dump is read into tables of values, and a text keeps its blank lines and dashes", () => {
    const dump = parseDump(DUMP);
    const [payments, issues] = dump.tables;

    equal(dump.tables.map((table) => table.name), ["billing.payments", "community_issues.issues"]);
    equal(payments.columns, ["id", "created_at", "occurred_at", "description"]);
    equal(payments.rows.length, 2);
    equal(textOf(valueOf(payments, payments.rows[0], "description")), "It's paid;\n\n-- kept");
    equal(valueOf(payments, payments.rows[1], "description"), "NULL");
    equal([issues.overriding, payments.overriding], [true, false]);
    equal(issues.rows, [["'33333333-3333-7333-8333-333333333333'", "7", "-2"]]);
    equal(dump.sequences, ["SELECT pg_catalog.setval('community_issues.issues_number_seq', 7, true);"]);
  });

  test("a demo row's id is numbered, and a reference row's id is kept", () => {
    const tables = parseDump(DUMP).tables;
    const numbered = withNumberedIds(tables, new Set(["22222222-2222-7222-8222-222222222222"]));

    equal(numbered[0].rows.map((row) => row[0]), [
      "'00000000-0000-7000-8000-000000000001'",
      "'22222222-2222-7222-8222-222222222222'",
    ]);

    equal(numbered[1].rows[0][0], "'00000000-0000-7000-8000-000000000002'");
  });

  test("a time of the plan is moved, and a time the database set becomes the row's own time", () => {
    const [payments] = parseDump(DUMP).tables;

    const types = new Map([
      ["id", "uuid"],
      ["created_at", "timestamp with time zone"],
      ["occurred_at", "timestamp with time zone"],
      ["description", "text"],
    ]);

    const seed = new SeedRows([payments], {
      types: new Map([["billing.payments", types]]),
      beganAt: new Date("2026-12-23T19:00:00Z"),
      communityEnd: new Date("2025-08-31T23:00:00Z"),
      reviewDaysAgo: new Map(),
    });

    equal(seed.tables()[0].rows[1], [
      "'22222222-2222-7222-8222-222222222222'",
      "demo.noon(-3, 9)",
      "demo.noon(-3, 9)",
      "NULL",
    ]);
  });
});
