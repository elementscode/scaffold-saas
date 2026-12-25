import { Request, Response, test, equal, throws } from "@elements/app";
import { saveProduct } from "@elements/billing";
import { BillingAction } from "@elements/billing/models";
import { EmailAction } from "@elements/email/models";
import loadEmailLog from "@elements/email/pages/messages";
import * as auth from "@elements/auth";
import { AuthAction } from "@elements/auth/models";
import { AccountingLedgerAction } from "@elements/accounting-ledger/models";
import loadJournal from "@elements/accounting-ledger/pages/journal";
import { InvestorReportsAction } from "@elements/investor-reports/models";
import { MetricsCashAction } from "@elements/metrics-cash/models";
import { BankFeedsAction } from "@elements/bank-feeds/models";
import { BankFeedsPlaidAction } from "@elements/bank-feeds-plaid/models";
import { CommunityDiscussAction } from "@elements/community-discuss/models";
import { CommunityIssuesAction, IssueSource } from "@elements/community-issues/models";
import { MetricsSaasAction } from "@elements/metrics-saas/models";
import { PayrollAction } from "@elements/payroll/models";
import {
  authorizeBankFeeds,
  authorizeBankFeedsPlaid,
  authorizeBilling,
  authorizeCommunityDiscuss,
  authorizeCommunityIssues,
  authorizeEmail,
  authorizeAuth,
  authorizeLedger,
  authorizeMetricsCash,
  authorizeMetricsSaas,
  authorizePayroll,
  authorizeInvestorReports,
  hasSupportApiToken,
  mayLedger,
  requireInvestor,
} from "./guard";

/* A request of the JSON API with an Authorization header, or with none. */
function apiRequest(authorization?: string): Request {
  return { headers: authorization === undefined ? {} : { authorization } } as unknown as Request;
}

test("the support tracker's API token", () => {
  test("with no token, an empty one or one of only spaces every request is refused", () => {
    for (const token of [undefined as unknown as string, "", "   ", "\t\n"]) {
      const configured = token === undefined ? "" : token;

      equal(hasSupportApiToken(apiRequest(), configured), false);
      equal(hasSupportApiToken(apiRequest(""), configured), false);
      equal(hasSupportApiToken(apiRequest("Bearer "), configured), false);
      equal(hasSupportApiToken(apiRequest(`Bearer ${configured}`), configured), false);
      equal(hasSupportApiToken(undefined, configured), false);
    }

    equal(hasSupportApiToken(apiRequest("Bearer null"), null as unknown as string), false);
  });

  test("the app's token is accepted, and another token, a longer one and a missing header are refused", () => {
    const token = "made-up-support-token";

    equal(hasSupportApiToken(apiRequest(`Bearer ${token}`), token), true);
    equal(hasSupportApiToken(apiRequest("Bearer made-up-support-tokeX"), token), false);
    equal(hasSupportApiToken(apiRequest(`Bearer ${token}x`), token), false);
    equal(hasSupportApiToken(apiRequest(token), token), false);
    equal(hasSupportApiToken(apiRequest(""), token), false);
    equal(hasSupportApiToken(apiRequest(), token), false);
    equal(hasSupportApiToken(undefined, token), false);
  });
});

/* The status of the error a call throws, or 0 when it returns. */
async function statusOf(call: () => unknown): Promise<number> {
  try {
    await call();
  } catch (error) {
    return (error as { statusCode?: number }).statusCode ?? -1;
  }

  return 0;
}

function signInWith(roles: string[]): string {
  const user = auth.createUser({ email: `${roles.join("-") || "none"}@example.com`, name: "Test", roles });

  auth.signIn(user.id);

  return user.id;
}

test("who may do what", () => {
  test("nobody signed in is refused with 401", () => {
    const error = throws(() => authorizeLedger(AccountingLedgerAction.Read)) as Error & { statusCode?: number };

    equal(error.statusCode, 401);
  });

  test("a customer manages their own subscription and is refused the billing pages, and nobody signed in is refused both", () => {
    const nobody = throws(() => authorizeBilling(BillingAction.ManageOwnSubscription, { userId: null })) as Error & {
      statusCode?: number;
    };

    equal(nobody.statusCode, 401);

    const userId = signInWith([]);

    equal(authorizeBilling(BillingAction.ManageOwnSubscription, { userId }), true);

    const error = throws(() => authorizeBilling(BillingAction.Read)) as Error & { statusCode?: number };

    equal(error.statusCode, 403);
  });

  test("a person's own subscription is theirs alone: another user's id, no id and no user are refused", async () => {
    const other = auth.createUser({ email: "other@example.com", name: "Other", roles: [] });

    equal(await statusOf(() => authorizeBilling(BillingAction.ManageOwnSubscription, { userId: other.id })), 401);
    equal(await statusOf(() => authorizeBilling(BillingAction.ManageOwnSubscription, { userId: null })), 401);
    equal(await statusOf(() => authorizeBilling(BillingAction.ManageOwnSubscription)), 401);

    const userId = signInWith([]);

    equal(await statusOf(() => authorizeBilling(BillingAction.ManageOwnSubscription, { userId: other.id })), 403);
    equal(await statusOf(() => authorizeBilling(BillingAction.ManageOwnSubscription, { userId: null })), 403);
    equal(await statusOf(() => authorizeBilling(BillingAction.ManageOwnSubscription)), 403);
    equal(authorizeBilling(BillingAction.ManageOwnSubscription, { userId }), true);

    // Finance holds every role of the billing pages, and another person's
    // own subscription is still not theirs to manage through this action.
    signInWith(["employee", "finance"]);

    equal(await statusOf(() => authorizeBilling(BillingAction.ManageOwnSubscription, { userId })), 403);
  });

  test("no hook allows anything with nobody signed in, but reading the public community", async () => {
    equal(await statusOf(() => authorizeLedger(AccountingLedgerAction.Read)), 401);
    equal(await statusOf(() => authorizeBankFeeds(BankFeedsAction.Read)), 401);
    equal(await statusOf(() => authorizeBankFeedsPlaid(BankFeedsPlaidAction.Read)), 401);
    equal(await statusOf(() => authorizeBilling(BillingAction.Read)), 401);
    equal(await statusOf(() => authorizePayroll(PayrollAction.Read)), 401);
    equal(await statusOf(() => authorizeMetricsSaas(MetricsSaasAction.Read)), 401);
    equal(await statusOf(() => authorizeMetricsCash(MetricsCashAction.Read)), 401);
    equal(await statusOf(() => authorizeInvestorReports(InvestorReportsAction.Read)), 401);
    equal(await statusOf(() => authorizeEmail(EmailAction.ReadLog)), 401);
    equal(await statusOf(() => authorizeAuth(AuthAction.ReadUsers)), 401);

    equal(authorizeCommunityDiscuss(CommunityDiscussAction.Read), true);
    equal(authorizeCommunityDiscuss(CommunityDiscussAction.Post), false);
    equal(authorizeCommunityDiscuss(CommunityDiscussAction.Moderate), false);

    const web = { source: IssueSource.Web };

    equal(authorizeCommunityIssues(CommunityIssuesAction.Read, web), true);
    equal(authorizeCommunityIssues(CommunityIssuesAction.Create, web), false);
    equal(authorizeCommunityIssues(CommunityIssuesAction.Comment, web), false);
    equal(authorizeCommunityIssues(CommunityIssuesAction.Triage, web), false);
  });

  test("a customer posts and comments in the community, and does not moderate or triage", () => {
    signInWith([]);

    equal(authorizeCommunityDiscuss(CommunityDiscussAction.Post), true);
    equal(authorizeCommunityDiscuss(CommunityDiscussAction.Moderate), false);
    equal(authorizeCommunityIssues(CommunityIssuesAction.Create, { source: IssueSource.Web }), true);
    equal(authorizeCommunityIssues(CommunityIssuesAction.Comment, { source: IssueSource.Web }), true);
    equal(authorizeCommunityIssues(CommunityIssuesAction.Triage, { source: IssueSource.Web }), false);
  });

  test("a person who works at the company posts, comments, moderates and triages", () => {
    signInWith(["employee"]);

    equal(authorizeCommunityDiscuss(CommunityDiscussAction.Post), true);
    equal(authorizeCommunityDiscuss(CommunityDiscussAction.Moderate), true);
    equal(authorizeCommunityIssues(CommunityIssuesAction.Create, { source: IssueSource.Web }), true);
    equal(authorizeCommunityIssues(CommunityIssuesAction.Comment, { source: IssueSource.Web }), true);
    equal(authorizeCommunityIssues(CommunityIssuesAction.Triage, { source: IssueSource.Web }), true);
  });

  test("a signed-in person who is neither a customer nor staff reads the community and posts nothing", () => {
    // An investor, and an account with a role of the business application
    // and not the employee role, are signed in and are not customers.
    for (const roles of [["investor"], ["finance"], ["admin"], ["a-role-of-another-app"]]) {
      signInWith(roles);

      equal(authorizeCommunityDiscuss(CommunityDiscussAction.Read), true, roles.join());
      equal(authorizeCommunityDiscuss(CommunityDiscussAction.Post), false, roles.join());
      equal(authorizeCommunityDiscuss(CommunityDiscussAction.Moderate), false, roles.join());

      const web = { source: IssueSource.Web };

      equal(authorizeCommunityIssues(CommunityIssuesAction.Read, web), true, roles.join());
      equal(authorizeCommunityIssues(CommunityIssuesAction.Create, web), false, roles.join());
      equal(authorizeCommunityIssues(CommunityIssuesAction.Comment, web), false, roles.join());
      equal(authorizeCommunityIssues(CommunityIssuesAction.Triage, web), false, roles.join());
    }
  });

  test("no person on a page submits an issue for another person, whatever their roles, with or without the token", () => {
    const token = "made-up-support-token";
    const web = { source: IssueSource.Web };
    const webWithToken = { source: IssueSource.Web, request: apiRequest(`Bearer ${token}`) };

    equal(authorizeCommunityIssues(CommunityIssuesAction.SubmitForOthers, web, token), false);
    equal(authorizeCommunityIssues(CommunityIssuesAction.SubmitForOthers, webWithToken, token), false);

    for (const roles of [[], ["employee"], ["employee", "finance", "admin"], ["investor"]]) {
      signInWith(roles);

      equal(authorizeCommunityIssues(CommunityIssuesAction.SubmitForOthers, web, token), false, roles.join());
      equal(authorizeCommunityIssues(CommunityIssuesAction.SubmitForOthers, webWithToken, token), false, roles.join());
    }
  });

  test("the JSON API of the support tracker refuses every action without the app's token, signed in or not", () => {
    const token = "made-up-support-token";
    const api = { source: IssueSource.Api, request: apiRequest(), keyIssueId: crypto.randomUUID() };
    const wrong = { source: IssueSource.Api, request: apiRequest("Bearer wrong"), keyIssueId: crypto.randomUUID() };

    const actions = [
      CommunityIssuesAction.Read,
      CommunityIssuesAction.Create,
      CommunityIssuesAction.Comment,
      CommunityIssuesAction.Triage,
      CommunityIssuesAction.SubmitForOthers,
    ];

    for (const action of actions) {
      equal(authorizeCommunityIssues(action, api, token), false);
      equal(authorizeCommunityIssues(action, wrong, token), false);
      equal(authorizeCommunityIssues(action, api, ""), false);
      equal(authorizeCommunityIssues(action, { ...api, request: apiRequest("Bearer ") }, ""), false);
    }

    signInWith(["employee", "finance", "admin"]);

    for (const action of actions) {
      equal(authorizeCommunityIssues(action, api, token), false);
      equal(authorizeCommunityIssues(action, wrong, token), false);
    }
  });

  test("asked a second time with no record, the JSON API's hook still refuses without the app's token", () => {
    const token = "made-up-support-token";

    // The package asks again with no issue and no tracking key after the
    // hook refuses a stored issue. The answer is the same.
    const bare = { source: IssueSource.Api, request: apiRequest() };
    const wrong = { source: IssueSource.Api, request: apiRequest("Bearer wrong") };
    const noRequest = { source: IssueSource.Api };

    const actions = [
      CommunityIssuesAction.Read,
      CommunityIssuesAction.Create,
      CommunityIssuesAction.Comment,
      CommunityIssuesAction.Triage,
      CommunityIssuesAction.SubmitForOthers,
    ];

    for (const signedIn of [false, true]) {
      if (signedIn) {
        signInWith(["employee", "finance", "admin"]);
      }

      for (const action of actions) {
        equal(authorizeCommunityIssues(action, bare, token), false);
        equal(authorizeCommunityIssues(action, wrong, token), false);
        equal(authorizeCommunityIssues(action, noRequest, token), false);
        equal(authorizeCommunityIssues(action, bare, ""), false);
      }
    }
  });

  test("with the app's token the JSON API submits and reads, comments only with an issue's tracking key, and never triages", () => {
    const token = "made-up-support-token";
    const api = { source: IssueSource.Api, request: apiRequest(`Bearer ${token}`) };
    const keyed = { ...api, keyIssueId: crypto.randomUUID() };

    equal(authorizeCommunityIssues(CommunityIssuesAction.Read, api, token), true);
    equal(authorizeCommunityIssues(CommunityIssuesAction.Create, api, token), true);
    equal(authorizeCommunityIssues(CommunityIssuesAction.SubmitForOthers, api, token), true);
    equal(authorizeCommunityIssues(CommunityIssuesAction.Comment, api, token), false);
    equal(authorizeCommunityIssues(CommunityIssuesAction.Comment, keyed, token), true);
    equal(authorizeCommunityIssues(CommunityIssuesAction.Triage, api, token), false);
    equal(authorizeCommunityIssues(CommunityIssuesAction.Triage, keyed, token), false);

    // A signed-in member of staff who calls the API with the token is not
    // staff there either.
    signInWith(["employee", "finance", "admin"]);

    equal(authorizeCommunityIssues(CommunityIssuesAction.Triage, api, token), false);
    equal(authorizeCommunityIssues(CommunityIssuesAction.Comment, api, token), false);
  });

  test("an employee without the finance role is refused the books with 403", () => {
    signInWith(["employee"]);

    const error = throws(() => authorizeLedger(AccountingLedgerAction.Approve)) as Error & { statusCode?: number };

    equal(error.statusCode, 403);
  });

  test("an employee with the finance role may use the books and not the users page", () => {
    signInWith(["employee", "finance"]);

    authorizeLedger(AccountingLedgerAction.Read);
    authorizeLedger(AccountingLedgerAction.Approve);

    const error = throws(() => authorizeAuth(AuthAction.ManageRoles)) as Error & { statusCode?: number };

    equal(error.statusCode, 403);
  });

  test("mayLedger answers without throwing: yes for finance, no for another employee and for nobody", () => {
    equal(mayLedger(AccountingLedgerAction.Read), false);

    signInWith(["employee"]);

    equal(mayLedger(AccountingLedgerAction.Read), false);

    signInWith(["employee", "finance"]);

    equal(mayLedger(AccountingLedgerAction.Read), true);
    equal(mayLedger(AccountingLedgerAction.Post), true);
  });

  test("the finance role alone is not enough: roles are intersecting sets", () => {
    signInWith(["finance"]);

    throws(() => authorizeLedger(AccountingLedgerAction.Read));
  });

  test("an admin may manage users", () => {
    signInWith(["employee", "admin"]);

    authorizeAuth(AuthAction.ManageRoles);
  });

  test("an admin may read the email log and manage the suppressed addresses, and finance may not", () => {
    signInWith(["employee", "admin"]);

    authorizeEmail(EmailAction.ReadLog);
    authorizeEmail(EmailAction.ManageSuppressions);

    signInWith(["employee", "finance"]);

    const error = throws(() => authorizeEmail(EmailAction.ReadLog)) as Error & { statusCode?: number };

    equal(error.statusCode, 403);
  });

  test("a package's page and rpc function refuse an employee without the role, through the package's own check", () => {
    signInWith(["employee"]);

    // The checks above call the app's functions. These call the packages,
    // which call the same functions as hooks and have to wait for them.
    const request = { params: {}, query: {} } as unknown as Request;
    const response = {} as Response;

    const journal = throws(() => loadJournal(request, response)) as Error & { statusCode?: number };
    const emailLog = throws(() => loadEmailLog(request, response)) as Error & { statusCode?: number };
    const product = throws(() => {
      return saveProduct({ name: "Refused", description: "", features: [], active: true });
    }) as Error & { statusCode?: number };

    equal(journal.statusCode, 403);
    equal(emailLog.statusCode, 403);
    equal(product.statusCode, 403);
  });

  test("an investor may read the investor reports, and nothing else", () => {
    signInWith(["investor"]);

    authorizeInvestorReports(InvestorReportsAction.Read);
    requireInvestor();

    const manage = throws(() => authorizeInvestorReports(InvestorReportsAction.Manage)) as Error & { statusCode?: number };
    const runway = throws(() => authorizeMetricsCash(MetricsCashAction.Read)) as Error & { statusCode?: number };
    const books = throws(() => authorizeLedger(AccountingLedgerAction.Read)) as Error & { statusCode?: number };

    equal(manage.statusCode, 403);
    equal(runway.statusCode, 403);
    equal(books.statusCode, 403);
  });

  test("finance may write and read the investor reports and the runway, and is not an investor", () => {
    signInWith(["employee", "finance"]);

    authorizeInvestorReports(InvestorReportsAction.Manage);
    authorizeInvestorReports(InvestorReportsAction.Read);
    authorizeMetricsCash(MetricsCashAction.Read);

    const error = throws(() => requireInvestor()) as Error & { statusCode?: number };

    equal(error.statusCode, 403);
  });

  test("a customer and an employee without finance are refused the investor reports with 403", () => {
    signInWith([]);

    const customer = throws(() => authorizeInvestorReports(InvestorReportsAction.Read)) as Error & { statusCode?: number };

    equal(customer.statusCode, 403);
    equal((throws(() => requireInvestor()) as Error & { statusCode?: number }).statusCode, 403);

    signInWith(["employee"]);

    const employee = throws(() => authorizeInvestorReports(InvestorReportsAction.Read)) as Error & { statusCode?: number };

    equal(employee.statusCode, 403);
  });

  test("nobody signed in is refused the investor reports with 401", () => {
    const error = throws(() => authorizeInvestorReports(InvestorReportsAction.Read)) as Error & { statusCode?: number };

    equal(error.statusCode, 401);
  });
});
