import type { Router } from "@elements/app";
import { router as bankFeedsPlaidRouter } from "@elements/bank-feeds-plaid/router";
import { router as billingStripeRouter } from "@elements/billing-stripe/router";
import { router as issuesRouter } from "@elements/community-issues/router";
import { router as emailRouter } from "@elements/email/router";
import home from "#app/pages/home";
import pricing from "#app/pages/pricing";
import subscribe from "#app/pages/subscribe";
import checkoutTest from "#app/pages/checkout/test";
import checkoutThanks from "#app/pages/checkout/thanks";
import today from "#app/pages/today";
import setup from "#app/pages/setup";
import journal from "#app/pages/books/journal";
import equation from "#app/pages/books/equation";
import transaction from "#app/pages/books/transaction";
import accounts from "#app/pages/books/accounts";
import account from "#app/pages/books/account";
import statements from "#app/pages/books/statements";
import compare from "#app/pages/books/compare";
import review from "#app/pages/books/review";
import rules from "#app/pages/books/rules";
import booksCheck from "#app/pages/books/books-check";
import discussions from "#app/pages/community/discussions";
import discussCategory from "#app/pages/community/category";
import discussThread from "#app/pages/community/thread";
import newThread from "#app/pages/community/new-thread";
import discussSearch from "#app/pages/community/search";
import supportIssues from "#app/pages/support/issues";
import supportIssue from "#app/pages/support/issue";
import newIssue from "#app/pages/support/new-issue";
import myIssues from "#app/pages/support/my-issues";
import staffIssues from "#app/pages/staff/issues";
import staffIssue from "#app/pages/staff/issue";
import staffLabels from "#app/pages/staff/labels";
import staffCategories from "#app/pages/staff/categories";
import payrollPage from "#app/pages/payroll";
import metrics from "#app/pages/metrics";
import metricsMonth from "#app/pages/metrics-month";
import metricsMovement from "#app/pages/metrics-movement";
import metricsRunway from "#app/pages/metrics-runway";
import investorReports from "#app/pages/investor-reports/reports";
import investorReport from "#app/pages/investor-reports/report";
import capTable from "#app/pages/investor-reports/cap-table";
import investorsHome from "#app/pages/investors/home";
import investorsReport from "#app/pages/investors/report";
import users from "#app/pages/users";
import emailMessages from "#app/pages/email/messages";
import emailSuppressions from "#app/pages/email/suppressions";
import emailUnsubscribe from "#app/pages/email/unsubscribe";
import continueSignIn from "#app/pages/sign-in/continue";
import accountHome from "#app/pages/account/home";
import signIn from "#app/pages/sign-in";
import signUp from "#app/pages/sign-up";
import forgot from "#app/pages/forgot-password";
import reset from "#app/pages/reset-password";
import twoFactorCode from "#app/pages/two-factor";
import twoFactorSetup from "#app/pages/account/two-factor-setup";
import bankAccounts from "#app/pages/bank/accounts";
import bankAccount from "#app/pages/bank/account";
import bankReconcile from "#app/pages/bank/reconcile";
import bankStatement from "#app/pages/bank/statement";
import bankLink from "#app/pages/bank/link";
import bankReturn from "#app/pages/bank/return";
import billingOverview from "#app/pages/billing/overview";
import billingPayments from "#app/pages/billing/payments";
import billingSubscriptions from "#app/pages/billing/subscriptions";
import billingCustomers from "#app/pages/billing/customers";
import billingCustomer from "#app/pages/billing/customer";
import billingProducts from "#app/pages/billing/products";
import billingPayouts from "#app/pages/billing/payouts";

/**
 * One route of the app, as `app.route()` takes it: an address and the page
 * or the package's router that answers it.
 */
export type AppRoute = Extract<Parameters<Router["route"]>[0], { path: string }>;

/**
 * Every route of the app, in the order the router matches them. index.ts
 * registers each one, and app/routes.test.ts calls each one with nobody
 * signed in and as a customer, without the middleware, so a route added here
 * with no check of its own fails that test until it has one or is listed
 * there as a public page.
 *
 * @server
 */
export const ROUTES: AppRoute[] = [
  // The customer site.
  { path: "/", handler: home },
  { path: "/pricing", handler: pricing },
  { path: "/subscribe/:id", handler: subscribe },
  { path: "/checkout/test/:id", handler: checkoutTest },
  { path: "/checkout/thanks", handler: checkoutThanks },
  { path: "/account", handler: accountHome },

  // The community: the discussions and the support tracker. Anyone reads
  // them, and the middleware sends a person to sign in before the pages
  // that post. The fixed paths are routed before the ones with a parameter.
  // The pages staff manage are under /b/support.
  { path: "/community", handler: discussions },
  { path: "/community/new", handler: newThread },
  { path: "/community/search", handler: discussSearch },
  { path: "/community/c/:slug", handler: discussCategory },
  { path: "/community/threads/:id", handler: discussThread },
  { path: "/support", handler: supportIssues },
  { path: "/support/new", handler: newIssue },
  { path: "/support/mine", handler: myIssues },
  { path: "/support/:number", handler: supportIssue },

  // Another system or an agent submits an issue, reads its status and
  // comments on it as JSON. Each route asks the support tracker's authorize
  // hook, which checks the app's token.
  { path: "/api/*", handler: issuesRouter },

  // A reader of a marketing email opens its unsubscribe link, and a mail
  // program posts to the same address. Amazon SNS posts delivery, bounce and
  // complaint notifications to the webhook.
  { path: "/email/unsubscribe/:token", handler: emailUnsubscribe },
  { path: "/email/hooks/*", handler: emailRouter },

  // The investor reports, for a signed-in user with the investor role.
  { path: "/investors", handler: investorsHome },
  { path: "/investors/reports/:id", handler: investorsReport },

  // The business application.
  { path: "/b", handler: today },
  { path: "/b/setup", handler: setup },
  { path: "/b/users", handler: users },
  { path: "/b/email/messages", handler: emailMessages },
  { path: "/b/email/suppressions", handler: emailSuppressions },
  { path: "/signin", handler: signIn },
  { path: "/signup", handler: signUp },
  { path: "/signin/continue", handler: continueSignIn },
  { path: "/password/forgot", handler: forgot },
  { path: "/password/reset/:token", handler: reset },
  { path: "/signin/verify", handler: twoFactorCode },
  { path: "/account/twofactor", handler: twoFactorSetup },
  { path: "/b/books/journal", handler: journal },
  { path: "/b/books/equation", handler: equation },
  { path: "/b/books/transactions/:reference", handler: transaction },
  { path: "/b/books/accounts", handler: accounts },
  { path: "/b/books/accounts/:code", handler: account },
  { path: "/b/books/statements", handler: statements },
  { path: "/b/books/statements/compare", handler: compare },
  { path: "/b/books/review", handler: review },
  { path: "/b/books/rules", handler: rules },
  { path: "/b/books/check", handler: booksCheck },
  { path: "/b/support", handler: staffIssues },
  { path: "/b/support/labels", handler: staffLabels },
  { path: "/b/support/categories", handler: staffCategories },
  { path: "/b/support/:number", handler: staffIssue },
  { path: "/b/payroll", handler: payrollPage },
  { path: "/b/metrics", handler: metrics },
  { path: "/b/metrics/months/:month", handler: metricsMonth },
  { path: "/b/metrics/movement", handler: metricsMovement },
  { path: "/b/metrics/runway", handler: metricsRunway },
  { path: "/b/investors/reports", handler: investorReports },
  { path: "/b/investors/reports/:id", handler: investorReport },
  { path: "/b/investors/captable", handler: capTable },
  { path: "/b/bank", handler: bankAccounts },
  { path: "/b/bank/accounts/:id", handler: bankAccount },
  { path: "/b/bank/reconcile", handler: bankReconcile },
  { path: "/b/bank/reconcile/:statementId", handler: bankStatement },
  { path: "/b/bank/plaid", handler: bankLink },
  { path: "/b/bank/plaid/return", handler: bankReturn },
  { path: "/b/bank/plaid/*", handler: bankFeedsPlaidRouter },
  { path: "/billing/stripe/*", handler: billingStripeRouter },
  { path: "/b/billing", handler: billingOverview },
  { path: "/b/billing/payments", handler: billingPayments },
  { path: "/b/billing/subscriptions", handler: billingSubscriptions },
  { path: "/b/billing/customers", handler: billingCustomers },
  { path: "/b/billing/customers/:id", handler: billingCustomer },
  { path: "/b/billing/products", handler: billingProducts },
  { path: "/b/billing/payouts", handler: billingPayouts },];
