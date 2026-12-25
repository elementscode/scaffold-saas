import { timingSafeEqual } from "node:crypto";
import { ForbiddenError } from "@elements/app";
import type { Request } from "@elements/app";
import config from "#config";
import { BankFeedsAction } from "@elements/bank-feeds/models";
import { BankFeedsPlaidAction } from "@elements/bank-feeds-plaid/models";
import { BillingAction } from "@elements/billing/models";
import type { BillingRequest } from "@elements/billing/models";
import { CommunityDiscussAction } from "@elements/community-discuss/models";
import { CommunityIssuesAction, IssueSource } from "@elements/community-issues/models";
import { EmailAction } from "@elements/email/models";
import * as auth from "@elements/auth";
import { AuthAction, hasEveryRole } from "@elements/auth/models";
import { AccountingLedgerAction } from "@elements/accounting-ledger/models";
import { InvestorReportsAction } from "@elements/investor-reports/models";
import { MetricsCashAction } from "@elements/metrics-cash/models";
import { PayrollAction } from "@elements/payroll/models";
import { MetricsSaasAction } from "@elements/metrics-saas/models";
import { ADMIN, EMPLOYEE, FINANCE, INVESTOR } from "./access";
import { isCustomer, isStaff } from "./routes";

/*
 * Who may do what, for every package the app installs. Each package tells
 * its authorize hook the action a person is taking, and the table for that
 * package gives the roles the action requires. A user needs every role in
 * the list. auth.requireRoles throws AuthError (401) when nobody is
 * signed in and ForbiddenError (403) when a role is missing.
 *
 * To change who may do something, change its row. A new action in a package
 * is a type error here until it has a row.
 */

const ACCOUNTING_LEDGER: Record<AccountingLedgerAction, string[]> = {
  [AccountingLedgerAction.Read]: FINANCE,
  [AccountingLedgerAction.Post]: FINANCE,
  [AccountingLedgerAction.ManageAccounts]: FINANCE,
  [AccountingLedgerAction.Approve]: FINANCE,
  [AccountingLedgerAction.ManageRules]: FINANCE,
  [AccountingLedgerAction.Verify]: FINANCE,
  [AccountingLedgerAction.Close]: FINANCE,
};

const BANK_FEEDS: Record<BankFeedsAction, string[]> = {
  [BankFeedsAction.Read]: FINANCE,
  [BankFeedsAction.Import]: FINANCE,
  [BankFeedsAction.ManageAccounts]: FINANCE,
  [BankFeedsAction.Reconcile]: FINANCE,
};

const BANK_FEEDS_PLAID: Record<BankFeedsPlaidAction, string[]> = {
  [BankFeedsPlaidAction.Read]: FINANCE,
  [BankFeedsPlaidAction.Link]: FINANCE,
  [BankFeedsPlaidAction.Sync]: FINANCE,
};

/* A customer holds no role, so their own subscription requires none: any
   signed-in user subscribes, switches plan, cancels and resumes. */
const BILLING: Record<BillingAction, string[]> = {
  [BillingAction.Read]: FINANCE,
  [BillingAction.Import]: FINANCE,
  [BillingAction.ManageCatalog]: FINANCE,
  [BillingAction.ManageSubscriptions]: FINANCE,
  [BillingAction.ManageOwnSubscription]: [],
};

const PAYROLL: Record<PayrollAction, string[]> = {
  [PayrollAction.Read]: FINANCE,
  [PayrollAction.Import]: FINANCE,
};

const SAAS_METRICS: Record<MetricsSaasAction, string[]> = {
  [MetricsSaasAction.Read]: FINANCE,
};

const METRICS_CASH: Record<MetricsCashAction, string[]> = {
  [MetricsCashAction.Read]: FINANCE,
};

/*
 * The investor reports have two kinds of reader, so each action lists the
 * sets of roles that may take it, and a user needs every role of one set.
 * Finance writes and publishes the reports. An investor reads the
 * published ones and holds no role of the business application.
 */
const INVESTOR_REPORTS: Record<InvestorReportsAction, string[][]> = {
  [InvestorReportsAction.Manage]: [FINANCE],
  [InvestorReportsAction.Read]: [FINANCE, INVESTOR],
};

const EMAIL: Record<EmailAction, string[]> = {
  [EmailAction.ReadLog]: ADMIN,
  [EmailAction.ManageSuppressions]: ADMIN,
};

const AUTH: Record<AuthAction, string[]> = {
  [AuthAction.ReadUsers]: ADMIN,
  [AuthAction.ManageRoles]: ADMIN,
};

/*
 * The discussions and the support tracker are pages of the customer site.
 * Anyone reads them, signed in or not. The community is the customers'
 * and the company's: a customer posts, and so does a person who works at
 * the company, who also moderates the discussions and triages the issues.
 * A signed-in person who is neither, such as an investor, reads and does
 * not post. ANYONE, CUSTOMERS_AND_STAFF and NOBODY are not roles: they are
 * who an action is open to when a list of roles does not say it.
 */
const ANYONE = "anyone";
const CUSTOMERS_AND_STAFF = "customers and staff";
const NOBODY = "nobody";

type Who = typeof ANYONE | typeof CUSTOMERS_AND_STAFF | typeof NOBODY | string[];

const COMMUNITY_DISCUSS: Record<CommunityDiscussAction, Who> = {
  [CommunityDiscussAction.Read]: ANYONE,
  [CommunityDiscussAction.Post]: CUSTOMERS_AND_STAFF,
  [CommunityDiscussAction.Moderate]: EMPLOYEE,
};

/* SubmitForOthers files an issue under an email address the caller typed.
   No person on a page does that, whatever their roles: only the JSON API
   does, after its token check in authorizeCommunityIssues below. */
const COMMUNITY_ISSUES: Record<CommunityIssuesAction, Who> = {
  [CommunityIssuesAction.Read]: ANYONE,
  [CommunityIssuesAction.Create]: CUSTOMERS_AND_STAFF,
  [CommunityIssuesAction.Comment]: CUSTOMERS_AND_STAFF,
  [CommunityIssuesAction.Triage]: EMPLOYEE,
  [CommunityIssuesAction.SubmitForOthers]: NOBODY,
};

/* True when the current session is one of the people an action is open to. */
function isOpenTo(who: Who): boolean {
  if (who === NOBODY) {
    return false;
  }

  if (who === ANYONE) {
    return true;
  }

  const user = auth.currentUser();

  if (!user) {
    return false;
  }

  if (who === CUSTOMERS_AND_STAFF) {
    return isCustomer(user.roles) || isStaff(user.roles);
  }

  return hasEveryRole(user.roles, who);
}

/*
 * Each function below is a package's authorize hook. A package allows an
 * action only when its hook returns true, so each returns true after its
 * role check passes. A check that fails throws and returns nothing.
 */

/** @server */
export function authorizeLedger(action: AccountingLedgerAction): boolean {
  auth.requireRoles(ACCOUNTING_LEDGER[action]);

  return true;
}

/**
 * Whether the signed-in person may take an action in the ledger: they have
 * every role the table lists for it. It never throws, so a page of another
 * package can ask before it reads the books for a panel only finance sees.
 *
 * @server
 */
export function mayLedger(action: AccountingLedgerAction): boolean {
  return isOpenTo(ACCOUNTING_LEDGER[action]);
}

/** @server */
export function authorizeBankFeeds(action: BankFeedsAction): boolean {
  auth.requireRoles(BANK_FEEDS[action]);

  return true;
}

/** @server */
export function authorizeBankFeedsPlaid(action: BankFeedsPlaidAction): boolean {
  auth.requireRoles(BANK_FEEDS_PLAID[action]);

  return true;
}

/**
 * Billing's hook. A person's own subscription needs no role, so that action
 * is allowed only for the user billing names in `about`, who has to be the
 * signed-in user: a call that names another user, or none, is refused.
 *
 * @server
 */
export function authorizeBilling(action: BillingAction, about?: BillingRequest): boolean {
  const user = auth.requireRoles(BILLING[action]);

  if (action === BillingAction.ManageOwnSubscription && about?.userId !== user.id) {
    throw new ForbiddenError();
  }

  return true;
}

/** @server */
export function authorizePayroll(action: PayrollAction): boolean {
  auth.requireRoles(PAYROLL[action]);

  return true;
}

/** @server */
export function authorizeMetricsSaas(action: MetricsSaasAction): boolean {
  auth.requireRoles(SAAS_METRICS[action]);

  return true;
}

/** @server */
export function authorizeMetricsCash(action: MetricsCashAction): boolean {
  auth.requireRoles(METRICS_CASH[action]);

  return true;
}

/**
 * Throws AuthError (401) when nobody is signed in and ForbiddenError (403)
 * when the user holds none of the action's sets of roles in full.
 *
 * @server
 */
export function authorizeInvestorReports(action: InvestorReportsAction): boolean {
  const user = auth.requireUser();
  const allowed = INVESTOR_REPORTS[action].some((roles) => hasEveryRole(user.roles, roles));

  if (!allowed) {
    throw new ForbiddenError();
  }

  return true;
}

/** @server */
export function authorizeEmail(action: EmailAction): boolean {
  auth.requireRoles(EMAIL[action]);

  return true;
}

/** @server */
export function authorizeAuth(action: AuthAction): boolean {
  auth.requireRoles(AUTH[action]);

  return true;
}

/**
 * The discussions' hook. It answers false where the other hooks throw,
 * because the package also asks it which buttons to show a visitor.
 *
 * @server
 */
export function authorizeCommunityDiscuss(action: CommunityDiscussAction): boolean {
  return isOpenTo(COMMUNITY_DISCUSS[action]);
}

/**
 * True for a request of the support tracker's JSON API that carries the
 * app's token as `Authorization: Bearer <token>`. With no token in the
 * app's config, or one that is only spaces, the API refuses every request.
 * The two are compared in constant time, so how long a refusal takes says
 * nothing about the token. `token` is the app's own unless a test passes
 * one.
 *
 * @server
 */
export function hasSupportApiToken(request: Request | undefined, token: string = config.supportApiToken): boolean {
  if (typeof token !== "string" || token.trim() === "") {
    return false;
  }

  const sent = Buffer.from(String(request?.headers.authorization ?? ""));
  const expected = Buffer.from(`Bearer ${token}`);

  return sent.length === expected.length && timingSafeEqual(sent, expected);
}

/**
 * What the JSON API may do once its request carried the app's token. It
 * submits an issue for the person whose email address it sends, and reads
 * what any visitor reads. It is not staff: a private issue is read, and
 * commented on, only with that issue's tracking key, which the API was
 * given when it submitted the issue.
 */
function apiMay(action: CommunityIssuesAction, keyIssueId: string | undefined): boolean {
  switch (action) {
    case CommunityIssuesAction.Read:
    case CommunityIssuesAction.Create:
    case CommunityIssuesAction.SubmitForOthers:
      return true;

    case CommunityIssuesAction.Comment:
      return keyIssueId !== undefined;

    default:
      return false;
  }
}

/**
 * The support tracker's hook. A page and its buttons are open to the people
 * the table names. A request of the JSON API is another system or an
 * agent, which proves itself with the app's token before anything else is
 * asked, and then does what apiMay lists. `token` is the app's own unless a
 * test passes one.
 *
 * @server
 */
export function authorizeCommunityIssues(
  action: CommunityIssuesAction,
  about: { source: IssueSource; request?: Request; keyIssueId?: string },
  token: string = config.supportApiToken,
): boolean {
  if (about.source === IssueSource.Api) {
    return hasSupportApiToken(about.request, token) && apiMay(action, about.keyIssueId);
  }

  return isOpenTo(COMMUNITY_ISSUES[action]);
}

/*
 * The checks a route calls as its first line. Each throws AuthError (401)
 * when nobody is signed in and ForbiddenError (403) when a role is missing.
 * The middleware sends a visitor to the right page, and these are the check.
 */

/**
 * For a page of the customer site that any signed-in person opens: their
 * account, the checkout and the pages that post.
 *
 * @server
 */
export function requireSignedIn(): void {
  auth.requireUser();
}

/** @server */
export function requireEmployee(): void {
  auth.requireRoles(EMPLOYEE);
}

/** @server */
export function requireFinance(): void {
  auth.requireRoles(FINANCE);
}

/** @server */
export function requireInvestor(): void {
  auth.requireRoles(INVESTOR);
}

/** @server */
export function requireAdmin(): void {
  auth.requireRoles(ADMIN);
}
