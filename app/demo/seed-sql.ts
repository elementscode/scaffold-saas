import { PayoutStatus, SubscriptionStatus } from "@elements/billing/models";

/*
 * The SQL of the demo migration that is the same whatever the plan holds.
 * app/demo/generate.ts puts the parts together in this order:
 *
 *   1. ANCHORS      The schema `demo` and its functions, which work every
 *                   date out from the moment the migration is applied.
 *   2. (the rows)   One table in `demo` for each table the demo fills, a
 *                   copy of the real one with no trigger and no key, and
 *                   every row of the plan, written by generate.ts.
 *   3. NOT_YET      Takes out of those tables what has not happened yet.
 *   4. AS_OF_NOW    Sets each row that has a state to how it stands now.
 *   5. (the copy)   Copies what is left into the real tables, so every
 *                   constraint and trigger of the packages checks it.
 *   6. FINISH       Drops the schema `demo`.
 *
 * The plan covers every day to the end of the month two months after its
 * anchor month, so the rows include days that have not come. They are taken
 * out in the `demo` tables and never reach a real table, because the ledger
 * refuses to delete a posted transaction.
 *
 * Every name is written as Postgres stores it, in snake_case.
 */

/**
 * The schema and its functions.
 *
 * demo.moment() is the one place the clock is read: now(), or 23:00 UTC of
 * the day in the setting demo.today when a session has set one. The setting
 * is for checking the migration against other days and is never set by the
 * app (the top of app/demo/generate.ts says how to use it).
 *
 * Each function is one expression, so Postgres writes it into the
 * statement that calls it and no function is called for each value.
 */
export const ANCHORS = `
create schema demo;

-- The moment the migration is applied.
create function demo.moment()
returns timestamptz
language sql
stable
as $$
  select coalesce(
    (nullif(current_setting('demo.today', true), '')::date + time '23:00') at time zone 'UTC',
    now()
  )
$$;

-- Today, as the app counts it: the day in UTC.
create function demo.today()
returns date
language sql
stable
as $$
  select (demo.moment() at time zone 'UTC')::date
$$;

-- The first day of this month.
create function demo.this_month()
returns date
language sql
stable
as $$
  select date_trunc('month', demo.today())::date
$$;

-- The first day of the anchor month: this month when it is the third of
-- its quarter, or else the third month of the quarter before. The plan's
-- anchor month is the third of a quarter too, so a quarter of the plan
-- lands on a real quarter.
create function demo.anchor_month()
returns date
language sql
stable
as $$
  select (date_trunc('quarter', demo.this_month() + interval '1 month') - interval '1 month')::date
$$;

-- A day of a month counted from the anchor month. A month that is shorter
-- than the day ends on its last day, so day 31 is always the last day.
create function demo.day(month_offset integer, day_of_month integer)
returns date
language sql
stable
as $$
  select least(
    (demo.anchor_month() + make_interval(months => month_offset))::date + (day_of_month - 1),
    (demo.anchor_month() + make_interval(months => month_offset + 1))::date - 1
  )
$$;

-- Noon UTC of a day. A row that has a day and no time happened at noon.
create function demo.noon_of(on_day date)
returns timestamptz
language sql
immutable
as $$
  select (on_day + time '12:00') at time zone 'UTC'
$$;

create function demo.noon(month_offset integer, day_of_month integer)
returns timestamptz
language sql
stable
as $$
  select demo.noon_of(demo.day(month_offset, day_of_month))
$$;

-- A time of day, in UTC, on a day of a month.
create function demo.day_at(month_offset integer, day_of_month integer, at_time time)
returns timestamptz
language sql
stable
as $$
  select (demo.day(month_offset, day_of_month) + at_time) at time zone 'UTC'
$$;

-- A pay date: the day, or the Friday before it when it is a Saturday or a
-- Sunday.
create function demo.payday(month_offset integer, day_of_month integer)
returns date
language sql
stable
as $$
  select demo.day(month_offset, day_of_month) - case extract(isodow from demo.day(month_offset, day_of_month))
    when 6 then 1
    when 7 then 2
    else 0
  end
$$;

-- The day a number of days before today.
create function demo.days_ago(days integer)
returns date
language sql
stable
as $$
  select demo.today() - days
$$;

-- The moment a length of time before now.
create function demo.ago(length interval)
returns timestamptz
language sql
stable
as $$
  select demo.moment() - length
$$;

-- True for a time that has come, and for a day whose noon has come.
create function demo.happened(at_time timestamptz)
returns boolean
language sql
stable
as $$
  select at_time <= demo.moment()
$$;

create function demo.happened_on(on_day date)
returns boolean
language sql
stable
as $$
  select demo.noon_of(on_day) <= demo.moment()
$$;

-- The year and the quarter of a month, and both as a report writes them:
-- "Q3 2026".
create function demo.year(month_offset integer)
returns integer
language sql
stable
as $$
  select extract(year from demo.day(month_offset, 1))::integer
$$;

create function demo.quarter(month_offset integer)
returns integer
language sql
stable
as $$
  select extract(quarter from demo.day(month_offset, 1))::integer
$$;

create function demo.quarter_label(month_offset integer)
returns text
language sql
stable
as $$
  select 'Q' || demo.quarter(month_offset) || ' ' || demo.year(month_offset)
$$;

-- A day as text: "2026-09-30", "Sep 30, 2026", the month's name
-- "September", and the six digits a bank writes, "260930".
create function demo.iso(month_offset integer, day_of_month integer)
returns text
language sql
stable
as $$
  select to_char(demo.day(month_offset, day_of_month), 'YYYY-MM-DD')
$$;

create function demo.medium_day(month_offset integer, day_of_month integer)
returns text
language sql
stable
as $$
  select to_char(demo.day(month_offset, day_of_month), 'Mon FMDD, YYYY')
$$;

create function demo.month_name(month_offset integer)
returns text
language sql
stable
as $$
  select to_char(demo.day(month_offset, 1), 'FMMonth')
$$;

create function demo.yymmdd(on_day date)
returns text
language sql
stable
as $$
  select to_char(on_day, 'YYMMDD')
$$;
`;

/** The table that holds how each subscription stood on each day, which generate.ts fills from the plan. */
export const SUBSCRIPTION_STATES = `
-- How each subscription stood from a moment on, by its id at the vendor.
-- A subscription has the newest of its states that has come.
create table demo.subscription_states (
  vendor_id text not null,
  step integer not null,
  at_time timestamptz not null,
  status text not null,
  quantity integer not null,
  period_ends_at timestamptz not null,
  canceled_at timestamptz,
  ended_at timestamptz
);
`;

/**
 * Takes out what has not happened yet. A row goes with the row it depends
 * on: a subscription's history with the subscription, a customer with their
 * last subscription, a journal entry with the payment, pay run or bank
 * transaction it was posted from.
 */
export const NOT_YET = `
-- Billing: a trial that has not started does not exist, and neither does
-- its customer. A payment, a refund and a payout exist from their moment.
delete from demo.billing_subscriptions
where not demo.happened(started_at);

delete from demo.billing_subscription_changes c
where not demo.happened(c.occurred_at)
  or not exists (
    select 1
    from demo.billing_subscriptions s
    where s.id = c.subscription_id
  );

delete from demo.billing_customers c
where not exists (
  select 1
  from demo.billing_subscriptions s
  where s.customer_id = c.id
);

delete from demo.billing_payments
where not demo.happened(occurred_at);

delete from demo.billing_refunds
where not demo.happened(occurred_at);

delete from demo.billing_payouts
where not demo.happened(occurred_at);

-- Payroll: a pay run exists from noon of its pay date, with its lines,
-- its withdrawals and the app's note of its journal entry.
delete from demo.payroll_pay_runs
where not demo.happened_on(paid_on);

delete from demo.payroll_pay_run_lines l
where not exists (
  select 1
  from demo.payroll_pay_runs r
  where r.id = l.pay_run_id
);

delete from demo.payroll_pay_run_withdrawals w
where not exists (
  select 1
  from demo.payroll_pay_runs r
  where r.id = w.pay_run_id
);

-- The bank has not shown the debits of the newest pay run, so the Today
-- page always has one pay run that waits for its bank debit.
create table demo.waiting_pay_runs as
select id
from demo.payroll_pay_runs
order by paid_on desc
limit 1;

delete from demo.bank_feeds_transactions b
using demo.payroll_debits d
where d.external_id = b.id
  and d.pay_run_id in (select id from demo.waiting_pay_runs);

-- The bank: a transaction exists from noon of its day. A payout's deposit
-- is a bank transaction dated the day the payout arrives.
delete from demo.bank_feeds_transactions
where not demo.happened_on(posted_on);

delete from demo.payroll_debits d
where not exists (
  select 1
  from demo.bank_feeds_transactions b
  where b.id = d.external_id
);

delete from demo.accounting_ledger_imports i
where not exists (
  select 1
  from demo.bank_feeds_transactions b
  where b.id::text = i.source_id
);

-- The journal: an entry exists when the record it was posted from does.
-- The opening entry has no record and always exists.
create table demo.posted_sources as
select 'demo' as source, 'opening' as source_id
union all
select 'billing.payment', id::text from demo.billing_payments
union all
select 'billing.refund', id::text from demo.billing_refunds
union all
select 'billing.payout', id::text from demo.billing_payouts
union all
select 'payroll.payRun', id::text from demo.payroll_pay_runs
union all
select 'bank', source_id from demo.accounting_ledger_imports;

delete from demo.accounting_ledger_transactions t
where not exists (
  select 1
  from demo.posted_sources p
  where p.source = t.source
    and p.source_id = t.source_id
);

delete from demo.accounting_ledger_entries e
where not exists (
  select 1
  from demo.accounting_ledger_transactions t
  where t.id = e.transaction_id
);

-- Bank statements: the three months before this month.
delete from demo.bank_feeds_statements
where period_ends_on >= demo.this_month()
  or period_ends_on < (demo.this_month() - interval '3 months')::date;
`;

/**
 * Sets each row that has a state to how it stands at the moment the
 * migration is applied. `draftUpdate` is the SQL string of the update a
 * report has while it is a draft.
 */
export function asOfNow(draftUpdate: string): string {
  return `
-- A subscription stands as the newest of its states that has come: in its
-- trial, active, past due between a failed renewal and its retry, or
-- canceled. A period or a trial may end in the future, and a cancellation
-- that was asked for may take effect then.
update demo.billing_subscriptions s
set
  status = n.status,
  quantity = n.quantity,
  current_period_ends_at = n.period_ends_at,
  canceled_at = n.canceled_at,
  ended_at = n.ended_at
from (
  select distinct on (vendor_id) *
  from demo.subscription_states
  where demo.happened(at_time)
  order by
    vendor_id,
    at_time desc,
    step desc
) n
where n.vendor_id = s.vendor_id;

-- A customer is as old as their first subscription.
update demo.billing_customers c
set
  created_at = f.started_at,
  updated_at = f.started_at
from (
  select
    customer_id,
    min(started_at) as started_at
  from demo.billing_subscriptions
  group by customer_id
) f
where f.customer_id = c.id;

-- The demo customer's workspace has the seats their plan has now.
update demo.public_workspaces w
set seats = s.quantity
from demo.billing_customers c
join demo.billing_subscriptions s on s.customer_id = c.id
where c.user_id = w.user_id
  and s.status = '${SubscriptionStatus.Active}';

-- A payout is in transit until noon of the day it arrives.
update demo.billing_payouts
set status = case
  when demo.happened_on(arrival_on) then '${PayoutStatus.Paid}'
  else '${PayoutStatus.InTransit}'
end;

-- The newest pay run waits for its bank debit.
update demo.payroll_pay_runs
set matched_at = null
where id in (select id from demo.waiting_pay_runs);

-- Finance reconciles a statement six days after its month ends. The
-- newest statement is still open, and it ends on the balance of the bank
-- transactions that exist.
update demo.bank_feeds_statements
set reconciled_at = demo.noon_of(period_ends_on + 6);

update demo.bank_feeds_statements s
set
  reconciled_at = null,
  reconciled_by_user_id = null,
  ending_balance_cents = a.opening_balance_cents + (
    select coalesce(sum(t.amount_cents), 0)
    from demo.bank_feeds_transactions t
    where t.account_id = s.account_id
      and t.posted_on <= s.period_ends_on
  )
from bank_feeds.accounts a
where a.id = s.account_id
  and s.period_ends_on = demo.this_month() - 1;

-- A report whose publishing day has not come is still a draft: it has no
-- stored copy, and the update of a draft.
update demo.investor_reports_reports
set
  created_at = demo.moment(),
  updated_at = demo.moment(),
  published_at = null,
  snapshot = null,
  update_text = ${draftUpdate}
where not demo.happened(published_at);

-- One report is written at a time, so only the oldest draft exists.
delete from demo.investor_reports_reports r
where r.published_at is null
  and exists (
    select 1
    from demo.investor_reports_reports older
    where older.published_at is null
      and (older.year, older.quarter) < (r.year, r.quarter)
  );
`;
}

/**
 * After the copy: the next journal entry takes the number after the
 * highest one kept, the schema is dropped, and the planner's numbers are
 * made current, so the ledger's daily check plans its queries for the real
 * sizes.
 */
export const FINISH = `
select pg_catalog.setval(
  'accounting_ledger.transaction_numbers',
  (
    select max(substr(reference, 4)::bigint)
    from accounting_ledger.transactions
  ),
  true
);

drop schema demo cascade;

analyze;
`;
