import { ANCHOR_MONTH, monthEnd } from "./plan";
import type { Day } from "./plan";

/*
 * How a day of the plan becomes a day of the real calendar.
 *
 * The demo migration holds no date. Where the plan has a day, the
 * migration has a call of one of the SQL functions app/demo/seed-sql.ts
 * creates, and the function works the real day out from now() when the
 * migration is applied. This file writes those calls. Nothing here reads
 * the clock, so the same plan always gives the same SQL text.
 *
 * A row belongs to a calendar unit, and its day is moved by that unit:
 *
 *   month    Most rows: a payment, a bank row, a statement. The day keeps
 *            its month, counted from the anchor month, and its day of the
 *            month: demo.day(-3, 15) is the 15th of the month three months
 *            before the anchor month. The last day of a month is written
 *            as day 31 and becomes the last day of the real month, so
 *            month ends stay month ends and periods have no gap.
 *   payday   A pay run and its bank debits: the 15th or the last day of
 *            its month, moved back to Friday from a weekend of the real
 *            calendar: demo.payday(-3, 15).
 *   review   A bank row that waits for review: a number of days before
 *            the day the migration is applied: demo.days_ago(4).
 *   ago      A post of the community: a length of time before the moment
 *            the migration is applied: demo.ago('3 days 04:00:00').
 */

/** The calendar unit a row's days are moved by. */
export type Calendar =
  | { unit: "month" }
  | { unit: "payday" }
  | { unit: "review"; daysAgo: number }
  | { unit: "ago"; end: Date };

export const BY_MONTH: Calendar = { unit: "month" };
export const BY_PAYDAY: Calendar = { unit: "payday" };

const DAY_MS = 24 * 60 * 60 * 1000;

function pad(value: number, width: number = 2): string {
  return String(value).padStart(width, "0");
}

/** How many months the month of a day is after the anchor month. A month before it is negative. */
export function monthsFromAnchor(day: Day): number {
  const index = (text: string): number => Number(text.slice(0, 4)) * 12 + Number(text.slice(5, 7));

  return index(day) - index(ANCHOR_MONTH);
}

/** The day of the month the migration asks for: the day's own, or 31 for the last day of its month. */
export function dayOfMonth(day: Day): number {
  return day === monthEnd(day) ? 31 : Number(day.slice(8, 10));
}

/** A day of the plan as the SQL that gives the real day, by month. */
export function dayExpression(day: Day): string {
  return `demo.day(${monthsFromAnchor(day)}, ${dayOfMonth(day)})`;
}

/** A pay date of the plan as the SQL that gives the real pay date: the 15th or the last day, on or before a weekend. */
export function paydayExpression(day: Day): string {
  const half = Number(day.slice(8, 10)) <= 15 ? 15 : 31;

  return `demo.payday(${monthsFromAnchor(day)}, ${half})`;
}

/** A day of the plan as SQL, moved by a row's calendar unit. */
export function dayIn(calendar: Calendar, day: Day): string {
  if (calendar.unit === "payday") {
    return paydayExpression(day);
  }

  if (calendar.unit === "review") {
    return `demo.days_ago(${calendar.daysAgo})`;
  }

  if (calendar.unit === "ago") {
    return `${agoExpression(new Date(`${day}T12:00:00Z`), calendar.end)}::date`;
  }

  return dayExpression(day);
}

/** Noon UTC of a day given as SQL. A day with no time of its own happened at noon. */
export function noonOf(dayAsSql: string): string {
  if (dayAsSql.startsWith("demo.day(")) {
    return dayAsSql.replace("demo.day(", "demo.noon(");
  }

  return `demo.noon_of(${dayAsSql})`;
}

/* The time of day of a time, in UTC, as "16:00:00", with the milliseconds when it has any. */
function clockOf(time: Date): string {
  const clock = `${pad(time.getUTCHours())}:${pad(time.getUTCMinutes())}:${pad(time.getUTCSeconds())}`;
  const ms = time.getUTCMilliseconds();

  return ms === 0 ? clock : `${clock}.${pad(ms, 3)}`;
}

/** A time of the plan as the SQL that gives the real time: the day moved by month, at the same time of day in UTC. */
export function timeExpression(time: Date): string {
  const day = time.toISOString().slice(0, 10);
  const clock = clockOf(time);

  if (clock === "12:00:00") {
    return noonOf(dayExpression(day));
  }

  return `demo.day_at(${monthsFromAnchor(day)}, ${dayOfMonth(day)}, '${clock}')`;
}

/** A time as the SQL that gives the moment as long before the migration is applied as the time is before `end`. */
export function agoExpression(time: Date, end: Date): string {
  const ms = end.getTime() - time.getTime();

  if (ms < 0) {
    throw new Error(`The demo has a post dated ${time.toISOString()}, after its last moment.`);
  }

  const days = Math.floor(ms / DAY_MS);
  const rest = new Date(ms - days * DAY_MS);

  return `demo.ago('${days} days ${clockOf(rest)}')`;
}

/** A time of the plan as SQL, moved by a row's calendar unit. */
export function timeIn(calendar: Calendar, time: Date): string {
  return calendar.unit === "ago" ? agoExpression(time, calendar.end) : timeExpression(time);
}

/*
 * The text between quotes of an SQL string, with each match of a pattern
 * replaced by an SQL expression: 'a 2025-06-30 b' becomes
 * ('a ' || demo.iso(0, 31) || ' b'). A text with no match is returned as
 * it is. The patterns used here match no quote, so they never match across
 * a doubled quote of the string.
 */
function spliced(literal: string, pattern: RegExp, expression: (match: RegExpMatchArray) => string): string {
  const inside = literal.slice(1, -1);
  const parts: string[] = [];
  let from = 0;

  for (const match of inside.matchAll(pattern)) {
    parts.push(`'${inside.slice(from, match.index)}'`, expression(match));
    from = (match.index ?? 0) + match[0].length;
  }

  if (parts.length === 0) {
    return literal;
  }

  return `(${[...parts, `'${inside.slice(from)}'`].join(" || ")})`;
}

/**
 * An SQL string of the plan with its marks written as SQL. The plan and
 * the reports mark a day inside a text, because the text is written before
 * the real day is known:
 *
 *   {{yymmdd:2025-06-13}}  the six digits a bank writes for the day
 *   {{month:2025-03}}      the name of the month, such as "March"
 */
export function textExpression(literal: string, calendar: Calendar): string {
  return spliced(literal, /\{\{(yymmdd|month):([0-9-]+)\}\}/g, (match) => {
    if (match[1] === "month") {
      return `demo.month_name(${monthsFromAnchor(`${match[2]}-01`)})`;
    }

    return `demo.yymmdd(${dayIn(calendar, match[2])})`;
  });
}

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/* The last month of a quarter as a day, such as "2025-03-01" for the first quarter of 2025. */
function lastMonthOfQuarter(year: number, quarter: number): Day {
  return `${year}-${pad(quarter * 3)}-01`;
}

/** The year of a report's quarter as the SQL that gives the year of the real quarter. */
export function quarterYearExpression(year: number, quarter: number): string {
  return `demo.year(${monthsFromAnchor(lastMonthOfQuarter(year, quarter))})`;
}

/** The number of a report's quarter as the SQL that gives the number of the real quarter. */
export function quarterNumberExpression(year: number, quarter: number): string {
  return `demo.quarter(${monthsFromAnchor(lastMonthOfQuarter(year, quarter))})`;
}

/**
 * The stored copy of a published report, a JSON document in an SQL string,
 * with every date in it written as SQL. A report names its period three
 * ways, and each is a string inside the document:
 *
 *   "2025-03-31"    a day of a statement
 *   "Q1 2025"       the heading of a period
 *   "Nov 15, 2027"  the day the runway says the cash runs out
 */
export function snapshotExpression(literal: string): string {
  const pattern = /(\d{4})-(\d{2})-(\d{2})|Q([1-4]) (\d{4})|([A-Z][a-z]{2}) (\d{1,2}), (\d{4})/g;

  const dated = spliced(literal, pattern, (match) => {
    if (match[1] !== undefined) {
      const day = match[0];

      return `demo.iso(${monthsFromAnchor(day)}, ${dayOfMonth(day)})`;
    }

    if (match[4] !== undefined) {
      return `demo.quarter_label(${monthsFromAnchor(lastMonthOfQuarter(Number(match[5]), Number(match[4])))})`;
    }

    const month = MONTH_NAMES.indexOf(match[6]);

    if (month < 0) {
      return `'${match[0]}'`;
    }

    const day = `${match[8]}-${pad(month + 1)}-${pad(Number(match[7]))}`;

    return `demo.medium_day(${monthsFromAnchor(day)}, ${dayOfMonth(day)})`;
  });

  return `${dated}::jsonb`;
}
