import { getAppUrl, isDeployMachine } from "@elements/app";
import config from "#config";
import * as ledger from "@elements/accounting-ledger";
import * as auth from "@elements/auth";
import * as authPassword from "@elements/auth-password";
import type { AuthPasswordOptions } from "@elements/auth-password";
import * as authTwoFactor from "@elements/auth-two-factor";
import * as bankFeeds from "@elements/bank-feeds";
import * as bankFeedsPlaid from "@elements/bank-feeds-plaid";
import type { BankFeedsPlaidOptions, PlaidLinkUrls } from "@elements/bank-feeds-plaid";
import * as billing from "@elements/billing";
import type { PayoutPosting } from "@elements/accounting-ledger/models";
import { PayoutStatus } from "@elements/billing/models";
import type { Payout } from "@elements/billing/models";
import * as billingStripe from "@elements/billing-stripe";
import * as communityDiscuss from "@elements/community-discuss";
import { replyFragment } from "@elements/community-discuss/models";
import * as communityIssues from "@elements/community-issues";
import type { IssuesHooks, IssuesOptions } from "@elements/community-issues";
import * as email from "@elements/email";
import { MessageKind } from "@elements/email/models";
import * as investorReports from "@elements/investor-reports";
import * as metricsCash from "@elements/metrics-cash";
import * as metricsSaas from "@elements/metrics-saas";
import * as payroll from "@elements/payroll";
import { provider as adp } from "@elements/payroll-adp";
import { provider as gusto } from "@elements/payroll-gusto";
import ResetEmail from "#app/emails/reset";
import { SendIssueReceivedJob } from "#app/jobs/send-issue-received";
import { SendIssueStatusChangedJob } from "#app/jobs/send-issue-status-changed";
import { SendReplyNotificationJob } from "#app/jobs/send-reply-notification";
import { SendReportPublishedJob } from "#app/jobs/send-report-published";
import {
  bankSignedBalance,
  correctBankTransaction,
  importBankTransaction,
  ledgerAccountOptions,
  withdrawBankTransaction,
} from "#app/shared/books/bank";
import { classify } from "#app/shared/books/classify";
import { postPayRun, repostPayRun } from "#app/shared/books/pay-runs";
import { CODES } from "#app/shared/books/chart";
import { portalAddress, stripeCheckout } from "#app/shared/checkout";
import { issueReferences, noteIssueMention } from "#app/shared/community";
import { deliverPlan } from "#app/shared/delivery";
import {
  authorizeAuth,
  authorizeBankFeeds,
  authorizeBankFeedsPlaid,
  authorizeBilling,
  authorizeCommunityDiscuss,
  authorizeCommunityIssues,
  authorizeEmail,
  authorizeInvestorReports,
  authorizeLedger,
  authorizeMetricsCash,
  authorizeMetricsSaas,
  authorizePayroll,
} from "#app/shared/guard";
import { reportNumbers } from "#app/shared/investors/numbers";
import { reportStatements } from "#app/shared/investors/statements";
import { investorUsers } from "#app/shared/investors/users";
import { issueUrl } from "#app/shared/support";
import { cashByMonth, incomeByMonth } from "#app/shared/metrics/cash";
import { personOf, staffUsers, userName } from "#app/shared/users";

/*
 * Every package the app installs is set up here, with one configure call
 * each, and connected to the others through hooks. The web server, the job
 * worker and tests all load the setup folder, so a job that syncs the bank
 * reports each transaction to the same hooks a request does.
 *
 * Every hook a package offers is passed, or a comment at its configure call
 * says why it is not.
 */

// config.jsoc types its values generally (a string is a string), and a
// package types its options precisely, so a call whose options have a
// literal type casts. The package checks the value when the app starts.

/* The id of the signed-in user, or null for nobody. Several packages ask. */
function currentUserId(): string | null {
  return auth.currentUser()?.id ?? null;
}

// onSignIn and onSignOut are not passed: the app keeps no record of a sign
// in, and where a person lands is the /signin/continue route.
auth.configure({
  authorize: authorizeAuth,
});

// Every email goes through the email package, which records it and gives
// it the app's layout. onBounced and onComplained are not passed: the
// package adds the address to its suppression list itself, and the app has
// nothing more to do. fetch is passed by a test only.
email.configure(config.mail, {
  authorize: authorizeEmail,
});

// Sign in is a password, then a code from an authenticator app for a user
// who has set one up. Password and two-factor do not know each other: after
// a correct password, the app asks two-factor whether a code is needed.
//
// The reset email answers something the person did, and it is keyed on the
// reset's id, so one reset link is sent once. The hook runs in the job
// worker, which runs the job again when the mail server refuses. The link
// is the app's route /password/reset/:token with the token of the reset.
//
// onSignUp is not passed: a new account gets nothing until Stripe reports
// its plan, which billing's onPlanChanged delivers.
authPassword.configure(config.authPassword as AuthPasswordOptions, {
  afterPassword: (user) => authTwoFactor.challenge(user),
  onResetRequested: (data) => {
    const url = `${getAppUrl()}/password/reset/${data.token}`;

    email.send({
      to: data.to,
      subject: data.subject,
      body: new ResetEmail({ layout: email.layoutData(), data, url }),
      kind: MessageKind.Transactional,
      userId: data.userId,
      idempotencyKey: `password-reset:${data.resetId}`,
    });
  },
});

// Two-factor has no hooks.
authTwoFactor.configure(config.authTwoFactor, {});

// The classify hook asks Claude for the account of an import no rule
// matched. It is passed only when ANTHROPIC_API_KEY is set. With no key the
// ledger has no hook, so such an import waits on the Review page with no
// suggestion and no reason, and nothing is called.
ledger.configure({}, {
  authorize: authorizeLedger,
  classify: config.anthropic.apiKey === "" ? undefined : classify,
});

// Bank transactions come from Plaid and from CSV files. Each posted one goes
// to the ledger as an import, and reconcile reads the ledger's balance. When
// the bank changes or takes back a transaction it reported before, the
// ledger corrects or withdraws that import, and reverses its journal entry
// when it was posted. A bank account's page offers the ledger's accounts,
// and a reconciled statement records the signed-in user.
bankFeeds.configure({}, {
  authorize: authorizeBankFeeds,
  onTransaction: importBankTransaction,
  onTransactionChanged: correctBankTransaction,
  onTransactionRemoved: withdrawBankTransaction,
  ledgerBalance: bankSignedBalance,
  ledgerAccounts: ledgerAccountOptions,
  currentUserId,
  userName,
});

/*
 * The two addresses of this app that Plaid is given when a bank is linked:
 * where it posts its webhook, which is the route "/b/bank/plaid/*" of
 * index.ts plus the router's /webhook, and where a bank's own sign-in page
 * sends the browser back, which is the route "/b/bank/plaid/return".
 */
function plaidLinkUrls(): PlaidLinkUrls {
  // Plaid cannot post to a local machine, and refuses a return address
  // that is not listed in its dashboard.
  if (!isDeployMachine()) {
    return {};
  }

  return {
    webhookUrl: `${getAppUrl()}/b/bank/plaid/webhook`,
    returnUrl: `${getAppUrl()}/b/bank/plaid/return`,
  };
}

// Plaid is told the id of the user who links a bank. Finance is signed in
// on that page, and "owner" is what the package sends with nobody.
bankFeedsPlaid.configure(config.bankFeedsPlaid as BankFeedsPlaidOptions, {
  authorize: authorizeBankFeedsPlaid,
  currentUserId: () => currentUserId() ?? "owner",
  linkUrls: plaidLinkUrls,
});

/* The calendar day of a time, as "2026-12-14", for a journal entry's date. */
function dayOf(time: Date): string {
  return time.toISOString().slice(0, 10);
}

/* True for a payout that did not reach the bank. */
function didNotArrive(status: PayoutStatus): boolean {
  return status === PayoutStatus.Failed || status === PayoutStatus.Canceled;
}

/* The source of a payout's journal entry. The entry's sourceId is the
   payout's id, and the ledger finds the entry of a payout by the two. */
const PAYOUT_SOURCE = "billing.payout";

/* A payout as the ledger posts it. Stripe's payout is in transit until the
   bank feed reports the deposit, which a rule posts against the same account. */
function payoutOf(payout: Payout): PayoutPosting {
  return {
    source: PAYOUT_SOURCE,
    sourceId: payout.id,
    postedOn: dayOf(payout.occurredAt),
    memo: "Stripe payout",
    amountCents: payout.amountCents,
    accounts: { bank: CODES.stripeInTransit },
  };
}

// Stripe is the payment vendor. Its one hook, fetch, is passed by a test.
billingStripe.configure(config.billingStripe);

// Each payment, refund and payout billing records becomes one journal
// entry, posted by the ledger's own functions in the same database
// transaction as the record. A customer's plan starting, changing or
// stopping is delivered by deliverPlan. A product or price saved on the
// products page is created or changed in Stripe by the same action, and
// with no Stripe key it is saved here and created in Stripe by its first
// checkout.
//
// The customer's pages are billing's: subscribe, the test checkout and the
// subscription on the account page. With a Stripe key, checkout sends the
// subscribe page to Stripe Checkout with the trial of the plan's product,
// and manageUrl gives the account page Stripe's billing portal. With no key
// neither is passed, so billing's test checkout takes their place and
// development needs no key.
//
// onSubscriptionChanged is not passed: onPlanChanged reports every change
// the app acts on, and the metrics read the subscriptions' history.
billing.configure(config.billing, {
  authorize: authorizeBilling,
  currentUserId,
  currentUserEmail: () => auth.currentUser()?.email ?? null,
  onPlanChanged: deliverPlan,
  onProductSaved: billingStripe.pushProduct,
  onPriceSaved: billingStripe.pushPrice,
  productUrl: billingStripe.productUrl,
  priceUrl: billingStripe.priceUrl,

  checkout: billingStripe.isConfigured() ? stripeCheckout : undefined,
  manageUrl: billingStripe.isConfigured() ? portalAddress : undefined,

  onPaid: (payment) => {
    ledger.postPayment({
      source: "billing.payment",
      sourceId: payment.id,
      postedOn: dayOf(payment.occurredAt),
      memo: payment.description || "Stripe payment",
      grossCents: payment.grossCents,
      feeCents: payment.feeCents,
      taxCents: payment.taxCents,
    });
  },

  onRefunded: (refund, payment) => {
    ledger.postRefund({
      source: "billing.refund",
      sourceId: refund.id,
      postedOn: dayOf(refund.occurredAt),
      memo: `Refund, ${payment.description ?? "payment"}`,
      amountCents: refund.amountCents,
      feeRefundedCents: refund.feeRefundedCents,
    });
  },

  onPayout: (payout) => {
    ledger.postPayout(payoutOf(payout));
  },

  // A payout that failed or was called off after it was recorded never
  // reached the bank, so the journal entry it has is reversed. The ledger
  // finds the entry by the source and the id payoutOf posts it with.
  onPayoutChanged: ({ payout, previousStatus }) => {
    if (didNotArrive(payout.status) && !didNotArrive(previousStatus)) {
      const posted = ledger.findPosting(PAYOUT_SOURCE, payout.id);

      if (posted) {
        ledger.reverse(posted.id);
      }
    }
  },
});

// Each pay run becomes one journal entry, in the same database transaction
// as the pay run, so a pay run is never stored without its entry. A
// corrected file gives a stored pay run other amounts: the entry the pay
// run has is reversed and the pay run is posted again. Both run inside an
// import, which shows a ValidationError to the person as the reason a file
// is refused, so an account missing from the chart is reported as one.
//
// onMatched is not passed: the bank debit of a pay run is posted by an
// import rule when the bank reports it, so a match has nothing to post.
payroll.configure(config.payroll, {
  providers: [adp, gusto],
  authorize: authorizePayroll,
  onPayRun: postPayRun,
  onPayRunChanged: (run) => repostPayRun(run),
});

// The subscription metrics read billing's subscriptions and their history
// through these two hooks and write nothing.
metricsSaas.configure(
  { currency: billing.billingOptions().currency },
  {
    authorize: authorizeMetricsSaas,
    subscriptions: () =>
      billing.listSubscriptions().map((row) => ({ ...row, recurringCents: billing.recurringCents(row) })),
    subscriptionChanges: () =>
      billing.listSubscriptionChanges().map((row) => ({ ...row, recurringCents: billing.recurringCents(row) })),
  },
);

// The cash metrics have no table. Burn, runway and run rate are worked out
// from the ledger's cash accounts and its income and cost accounts by month.
metricsCash.configure(config.metricsCash, {
  authorize: authorizeMetricsCash,
  cashByMonth: () => cashByMonth(),
  incomeByMonth,
});

// An investor report's statements come from the ledger, and its headline
// numbers from the cash metrics and the subscription metrics. A published
// report keeps its own copy of both and of the cap table. The signed-in
// user's id finds the holder an investor is, for their own holding, and the
// cap table page offers the users with the investor role to link a holder
// to. Publishing a report schedules the email to the investors inside the
// publishing transaction, so it is sent only for a report that is published.
investorReports.configure(config.investorReports, {
  authorize: authorizeInvestorReports,
  numbers: reportNumbers,
  statements: reportStatements,
  currentUserId,
  users: investorUsers,
  onPublished: (data) => {
    new SendReportPublishedJob(data).schedule();
  },
});

// The discussions, at /community. A post that says #12 shows issue 12 of
// the support tracker, and the issue's timeline says which thread mentioned
// it. A reply schedules one email for each person who follows the thread,
// inside the reply's transaction.
//
// onThreadCreated is not passed: nobody is told about a new thread.
communityDiscuss.configure(undefined, {
  authorize: authorizeCommunityDiscuss,
  currentUserId,
  user: personOf,
  references: issueReferences,
  onReferenced: noteIssueMention,
  onReplied: (reply, thread, followerUserIds) => {
    // The email's two links, to the route /community/threads/:id.
    const threadUrl = `${getAppUrl()}/community/threads/${thread.id}`;

    const data = communityDiscuss.replyNotificationData(reply, thread, {
      replyUrl: `${threadUrl}${replyFragment(reply.id)}`,
      threadUrl,
    });

    for (const userId of followerUserIds) {
      new SendReplyNotificationJob({ userId, replyId: reply.id, data }).schedule();
    }
  },
});

// The support tracker, at /support, with its JSON API at /api. The person
// who submitted an issue is told that it was received and each time staff
// change its status. Both emails are scheduled inside the tracker's
// transaction, and both link to the issue's page on the customer site. The
// JSON API answers a new issue with the same address.
//
// The API is another system that holds the app's token. It is not staff:
// it keeps the tracking key each new issue is answered with, and reads or
// comments on a private issue with that key.
//
// onCommented is not passed: a comment sends no email. onClosed is not
// passed: a close is a change of status, which onStatusChanged reports.
// The hooks have a name so app/shared/support.test.ts can call the API with
// a token of its own.
export const issuesHooks: IssuesHooks = {
  authorize: authorizeCommunityIssues,
  currentUserId,
  user: personOf,
  assignees: staffUsers,
  trackingUrl: issueUrl,
  onOpened: (issue) => {
    new SendIssueReceivedJob(communityIssues.issueReceivedData(issue, issueUrl(issue))).schedule();
  },
  onStatusChanged: (issue, from) => {
    const data = communityIssues.issueStatusChangedData(issue, from, issueUrl(issue));

    new SendIssueStatusChangedJob({ data, changedAt: Date.now() }).schedule();
  },
};

communityIssues.configure(config.communityIssues as IssuesOptions, issuesHooks);
