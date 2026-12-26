![The SaaS scaffold's home page, for software that prices machined parts: the headline, a Start a 14 day trial button and an example quote with its unit price.](.github/saas.png)

# SaaS

SaaS is a scaffold for a company that sells software by subscription: a
customer site with pricing, sign up, checkout, a community and support, and a
business side with billing, revenue metrics, the books, bank feeds, pay runs
and investor reports.

Install Elements and run this scaffold from its page:
https://elements.dev/scaffolds/saas

With Elements installed, `elements create <name> -from=elementscode/scaffold-saas`
creates a project from this scaffold.

## Sign-Ins

The app runs at `http://localhost:4000` with no keys, and its database starts
with the demo data of a software company: more than a year of customers,
payments, bank transactions and pay runs, ending on the day the database is
created. Customers use the site at `/`. The company's own people work at
`/b`.

Sign in with one click as a demo user: the sign-in page, `/signin`, lists
five on a card. Every demo user's password is `demo-password`.

- Maren Calloway, Owner. Roles `employee`, `finance` and `admin`: every page
  under `/b`, with Users and the email pages.
- Theo Lindqvist, Finance. Roles `employee` and `finance`: billing, banking,
  payroll, the books, metrics, investor reports, support and setup.
- Priya Raman, Employee. Role `employee`: the support tracker's staff pages
  at `/b/support`.
- Ines Okafor, Customer: the customer site, with the account of a customer
  who has a running plan.
- Camille Navarro, Investor. Role `investor`: the investor reports at
  `/investors`.

The role names `admin`, `employee`, `finance` and `investor` are declared in
`app/migrations/20261224204500-role-names.migration.sql`, which every
environment applies.

## Tour

1. Signed out, open `/pricing` and press "Start 14 day trial" on a plan. The
   subscribe page sends you to sign up, one button of the test payment page
   starts the subscription, and `/account` then shows the plan in its trial.
2. Sign in as Ines Okafor and open `/account`: her plan, its seats, each
   payment, and the buttons that switch the plan or cancel the subscription.
3. Sign in as Maren Calloway. Today, `/b`, shows recurring revenue, paying
   customers, profit this month, cash and runway.
4. Metrics, `/b/metrics`, has MRR, ARR, churn, net revenue retention and
   trial conversion. MRR Movement, `/b/metrics/movement`, splits each month
   into new, expansion, reactivation, contraction and churned revenue.
5. Payments, `/b/billing/payments`, lists each payment with Stripe's fee, and
   the Books column opens the journal entry the payment posted.
6. Pending Transactions, `/b/books/review`, lists the bank transactions that
   wait for an account. Pick an account for one and approve it to post its
   entry.
7. Statements, `/b/books/statements`, is the income statement and the
   balance sheet for the year to date, by quarter or by month.
8. Pay Runs, `/b/payroll`, reads a file exported from ADP or Gusto and
   matches each pay run to its bank debit.
9. Reports, `/b/investors/reports`, drafts the quarter's report from the
   books, the metrics and the cap table. Sign in as Camille Navarro to read
   the published reports at `/investors`.

## Features

- Subscriptions. Plans by the month or the year, priced by the seat, each
  with a trial. A customer switches plan, cancels and resumes on the account
  page. The test payment page starts a subscription with no keys set, and a
  Stripe key turns on Stripe Checkout and the billing portal.
- Metrics. MRR, ARR, paying customers, churn, net revenue retention and trial
  conversion, counted from the subscriptions. The MRR Movement page ends
  with a statement in which starting MRR plus net new MRR is ending MRR.
- Books. Each payment, refund, payout, bank transaction and pay run posts
  its journal entry in the same database transaction as the record, so the
  billing pages and the financial statements show the same money. The Books
  Check page, `/b/books/check`, checks every posted transaction.
- Bank feeds. Bank accounts linked through Plaid or imported from CSV files,
  rules that give each transaction its account, and reconcile against a
  statement.
- Payroll. Pay runs read from the files ADP and Gusto export, each matched
  to its bank debit and posted to the books.
- Investor reports. A report each quarter with the financial statements, the
  cap table and your update, published to investors who sign in to read it.
- Community and support. A discussion board, a support tracker with a JSON
  API, and an email to the customer when an issue's status changes.
- Sign-in. Email and password, a reset link, and a code from an
  authenticator app as a second step.

## Packages

- `@elements/auth`: the users, their roles and the role checks a route calls.
- `@elements/auth-password`: sign in with an email and a password, sign up
  and the reset link.
- `@elements/auth-two-factor`: a code from an authenticator app as a second
  step at sign in.
- `@elements/email`: every email the scaffold sends, with a layout, a log and
  a suppression list.
- `@elements/accounting-ledger`: the double-entry books and the financial
  statements.
- `@elements/bank-feeds`: bank accounts, their transactions, CSV import and
  reconcile.
- `@elements/bank-feeds-plaid`: links a bank through Plaid and syncs its
  transactions.
- `@elements/billing`: products, prices, customers, subscriptions, payments,
  refunds and payouts, and the pricing, subscribe and account pages.
- `@elements/billing-stripe`: Stripe Checkout, the billing portal and the
  Stripe webhook.
- `@elements/payroll`: pay runs read from the files a payroll provider
  exports.
- `@elements/payroll-adp`: reads the ADP payroll file.
- `@elements/payroll-gusto`: reads the Gusto payroll file.
- `@elements/metrics-saas`: monthly recurring revenue, churn and retention.
- `@elements/metrics-cash`: cash, burn, runway and run rate.
- `@elements/investor-reports`: quarterly investor reports and the cap table.
- `@elements/community-discuss`: the discussion board at `/community`.
- `@elements/community-issues`: the support tracker at `/support`, with a
  JSON API at `/api`.
- `@elements/ui`: the templates and styles every page is made of.

## Connections

`setup/packages.ts` has one `configure` call for each package. A package
reports an event by calling a hook, a function passed to its `configure`
call, and the hook calls another package.

- A billing payment posts a journal entry: `onPaid` of `billing.configure`
  calls `ledger.postPayment`. `onRefunded` calls `ledger.postRefund` and
  `onPayout` calls `ledger.postPayout`.
- A payout that fails has its entry reversed: `onPayoutChanged` calls
  `ledger.reverse`.
- A plan that starts, changes or stops is delivered to the customer:
  `onPlanChanged` is `deliverPlan` in `app/shared/delivery.ts`.
- Stripe takes the payment when a key is set: `checkout` is `stripeCheckout`
  and `manageUrl` is `portalAddress`, both in `app/shared/checkout.ts`. In
  development billing's test payment page takes the place of Stripe.
- A bank transaction goes to the ledger as an import: `onTransaction` of
  `bankFeeds.configure` is `importBankTransaction` in
  `app/shared/books/bank.ts`.
- A pay run posts a journal entry: `onPayRun` of `payroll.configure` is
  `postPayRun` in `app/shared/books/pay-runs.ts`.
- The subscription metrics read billing: the `subscriptions` hook of
  `metricsSaas.configure` calls `billing.listSubscriptions`.
- The cash metrics read the ledger: `cashByMonth` and `incomeByMonth` in
  `app/shared/metrics/cash.ts`.
- An investor report reads the books and the metrics: `statements` is
  `reportStatements` and `numbers` is `reportNumbers`, in
  `app/shared/investors`.
- A discussion post that says `#12` links issue 12 of the support tracker:
  `references` of `communityDiscuss.configure` is `issueReferences` in
  `app/shared/community.ts`.

## Layout

- `app/routes.ts` lists every route. `index.ts` registers each one and
  schedules the jobs: the daily Plaid sync, the daily check of the books, the
  renewal of test subscriptions and the account suggestions for imported
  bank transactions.
- Each page that is not public checks its own roles in its route, with a
  function of `app/shared/guard.ts` or the load function of a package. The
  test `app/routes.test.ts` calls every route with nobody signed in and as a
  customer.
- `app/pages` has one page for each route. A page's template passes the
  package's page the `links` that page leads to, so every address is
  written in the app.
- `setup/packages.ts` has every `configure` call and every hook.
- `app/shared` has the functions the hooks call, and `app/shared/guard.ts`
  decides who may do what, with one table of roles for each package.
- `app/shared/templates/site-layout/index.ehtml` is the menu of the pages
  under `/b`.
- `app/emails` and `app/jobs` have the emails and the jobs that send them.
- `app/migrations` has the app's own tables, the reference rows and the demo
  data.
- `app/demo` has the programs that write the demo data.
- `config.jsoc` has the packages, their settings and the name of each key.

## Keys

The scaffold runs with no keys, and `config.jsoc` reads each key by name.
`config/env/development.env` is tracked by git and holds the development
values of the three signing secrets, `EMAIL_SIGNING_SECRET`,
`OWNER_SETUP_SECRET` and `ISSUES_SECRET`. A key of a real
service, such as `STRIPE_SECRET_KEY`, goes in `config/env/development.env` for
development and in `config/env/production.env`, a file git ignores, for a
deploy. The setup page at `/b/setup` says which key each
step needs.

- Stripe. `STRIPE_SECRET_KEY` turns on Stripe Checkout and the billing
  portal, and `STRIPE_WEBHOOK_SECRET` the webhook at
  `/billing/stripe/webhook`. In development a plan button of `/pricing`
  leads to the subscribe page and on to billing's test payment page, which
  starts the subscription in the trial of the plan's product. A job records
  the first payment when the trial ends and renews the subscription each
  period. A product's trial is set on the Products page at
  `/b/billing/products`.
- Plaid. `PLAID_CLIENT_ID` and `PLAID_SECRET` turn on Link a Bank at
  `/b/bank/plaid`. `PLAID_ENV` is `sandbox` unless set. A bank account's
  page imports a CSV file in every setup.
- Claude. With `ANTHROPIC_API_KEY`, Claude suggests a ledger account for
  each imported bank transaction that the rules of the Rules page at
  `/b/books/rules` left open. A person picks or approves the account of each
  on the Pending Transactions page.
- Email. In development Elements writes each email to its log, and the Sent
  Email page at `/b/email/messages` lists each message. `EMAIL_LIVE=true`
  with `SMTP_HOST`, `SMTP_USER` and `SMTP_PASSWORD` sends the emails.
- Amazon SES. With `SES_CONFIGURATION_SET` and `SES_SNS_TOPIC_ARN` the
  webhook at `/email/hooks/sns` records each delivery, bounce and complaint
  that Amazon SES reports.
- `SUPPORT_API_TOKEN` is the token another system sends to the support
  tracker's JSON API at `/api`. The API answers a request that carries it.
  It answers a new issue with the issue's tracking key, and reads or
  comments on a private issue with that key.
- `EMAIL_SIGNING_SECRET` signs unsubscribe links, `OWNER_SETUP_SECRET` is
  the value of the link that creates the owner's account, and
  `ISSUES_SECRET` signs the tracking key of an issue. `config.jsoc` reads
  each with `env!()`. A deploy must set each to a long random value in
  `config/env/production.env`: the build stops with an error that names the
  variable until it is set.
- `DEMO=false` removes the demo users' card from the sign-in page. The card
  is drawn on a local machine, and a deployed app's sign-in page has the
  form alone.

## Sample Data

The demo data is a migration, the file of `app/migrations` whose name ends
`demo-company.migration.sql`, applied in development only. It computes every
date when it is applied, so the company's history ends on the day the
database is created. The chart of accounts, the starter rules, the
discussion categories and the support labels are two more migrations, which
every environment applies.

To start again from the demo data, delete the development database and apply
the migrations again:

```bash
elements db reset -force
elements db migrate
```

`app/demo/generate.ts` writes the demo migration, and `app/demo/users.ts`
lists the demo users. The top of `app/demo/generate.ts` says how to
regenerate the migration after a change to either.

## Tests

The build runs the tests on every save, and `elements test` prints the
results. The test files are the `*.test.ts` files under `app`. They cover
the route table, sign in and sign up, the journal entry of each
payment, refund, payout, bank transaction and pay run, the test checkout and
Stripe Checkout, plan delivery, the role tables, the investor report's
statements, the cash metrics and the demo data. See `elements man tests`.

## Deploy

```bash
elements deploy
```

`elements deploy` copies the app to an Ubuntu machine over SSH, runs the
tests, applies the migrations and serves the app. For the first machine,
follow `elements man deploy/aws`. `elements man deploy` has the rest.

Run `elements deploy domain` in the project, after the machine exists and
before the first deploy. The command gives the app a generated name under
elements.online, so the app is served over HTTPS from its first deploy. For a
domain of your own, see `elements man deploy/domain`.

A deploy reads `config/env/production.env`, a file git ignores. Before the
first deploy, run these three lines from the project folder. Each writes one
signing secret, a long random value, to that file:

```bash Terminal
printf '\nEMAIL_SIGNING_SECRET=%s\n' "$(openssl rand -hex 32)" >> config/env/production.env
printf '\nOWNER_SETUP_SECRET=%s\n' "$(openssl rand -hex 32)" >> config/env/production.env
printf '\nISSUES_SECRET=%s\n' "$(openssl rand -hex 32)" >> config/env/production.env
```

On Windows, in PowerShell:

```bash Terminal
$b = New-Object byte[] 32; [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); Add-Content config/env/production.env ("`nEMAIL_SIGNING_SECRET=" + (($b | ForEach-Object { $_.ToString("x2") }) -join ""))
$b = New-Object byte[] 32; [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); Add-Content config/env/production.env ("`nOWNER_SETUP_SECRET=" + (($b | ForEach-Object { $_.ToString("x2") }) -join ""))
$b = New-Object byte[] 32; [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); Add-Content config/env/production.env ("`nISSUES_SECRET=" + (($b | ForEach-Object { $_.ToString("x2") }) -join ""))
```

The keys of the services the company uses are optional and go in the same
file, one `NAME=value` on each line:

- `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`: Stripe Checkout takes the
  payment when a customer buys a plan, and the customer manages the plan in
  Stripe's billing portal.
- `PLAID_CLIENT_ID` and `PLAID_SECRET`: Link a Bank at `/b/bank/plaid`.
- `ANTHROPIC_API_KEY`: Claude suggests a ledger account for each imported
  bank transaction.
- `EMAIL_LIVE=true` with `SMTP_HOST`, `SMTP_USER` and `SMTP_PASSWORD` sends
  the emails, and `elements man deploy/email` writes those lines for Amazon
  SES. `SES_CONFIGURATION_SET` and `SES_SNS_TOPIC_ARN` record each delivery,
  bounce and complaint.

The demo migration applies in development only, so a deploy starts with the
chart of accounts and the role names. After the deploy, open
`/signup#setup=<the value of OWNER_SETUP_SECRET>` once and create your
account. That account is the owner.

## Changes

The code is yours to change, with an agent or by hand.

- `elements package search invoices` finds the packages for a feature
  before you write the feature, and
  `elements package show @elements/accounting-invoices` prints a package's
  README.
- `elements install @elements/accounting-invoices` adds a package. Then add
  its `configure` call to `setup/packages.ts` and its pages to
  `app/routes.ts`.
- `elements man` lists the manual's pages, and `elements man start/packages`
  says how to connect two packages.

## Support

Questions go to support@elements.dev. The other scaffolds are at
[elements.dev/scaffolds](https://elements.dev/scaffolds).

## License

MIT. See `LICENSE`.
