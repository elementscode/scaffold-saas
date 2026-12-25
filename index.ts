import "./setup";
import { App } from "@elements/app";
import config from "#config";
import * as bankFeedsPlaid from "@elements/bank-feeds-plaid";
import { RenewTestSubscriptionsJob } from "@elements/billing";
import { CheckBooksJob } from "#app/jobs/check-books";
import { ClassifyImportsJob } from "#app/jobs/classify-imports";
import forbidden from "#app/pages/errors/forbidden";
import notFound from "#app/pages/errors/not-found";
import unhandled from "#app/pages/errors/unhandled";
import { ROUTES } from "#app/routes";
import { gate } from "#app/shared/gate";

const app = new App();

/*
 * Who may open what. The pages of the customer site are open to anyone. Every
 * other page needs a signed-in user, and a person who is not signed in is
 * sent to sign in. The business application under /b also needs the employee role, so a customer who
 * opens it gets the 403 page. The investor pages under /investors check
 * the investor role themselves. The middleware reads the path the router
 * matches, and each page checks its own roles as well.
 */
app.use(gate);

// Every route of the app is a row of app/routes.ts, in the order the router
// matches them.
for (const route of ROUTES) {
  app.route(route);
}

// Plaid sends a webhook when a bank has new transactions. The daily sync
// covers a webhook that never arrived.
app.cron("every day at 5am", "plaid sync", () => bankFeedsPlaid.scheduleDailySync());

// Every rule of the ledger is checked against the stored books once a day.
// The Books Check page shows the same report.
app.cron("every day at 6am", "check the books", () => new CheckBooksJob().schedule());

// A subscription bought through billing's test checkout, which stands in
// for Stripe while the app has no Stripe key, is renewed each period.
app.cron("every 1h", "renew test subscriptions", () => new RenewTestSubscriptionsJob().schedule());

// Imported transactions that no rule matched get a suggested account.
app.cron("every 1m", "suggest accounts for imports", () => new ClassifyImportsJob().schedule());

app.error((req, res, err) => {
  switch (err.statusCode) {
    case 403:
      return forbidden(req, res, err);

    case 404:
      return notFound(req, res, err);

    default:
      return unhandled(req, res, err);
  }
});

app.start(config);
