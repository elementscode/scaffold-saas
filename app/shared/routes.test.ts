import { test, equal } from "@elements/app";
import { isBusiness, isPublic, isStaff, landingFor } from "./routes";

test("the map of the app", () => {
  test("the customer site and the sign-in pages are open to anyone", () => {
    equal(isPublic("/"), true);
    equal(isPublic("/pricing"), true);
    equal(isPublic("/subscribe/price_1"), true);
    equal(isPublic("/signin"), true);
    equal(isPublic("/signup"), true);
    equal(isPublic("/password/reset/abc123"), true);
    equal(isPublic("/signin/verify"), true);
  });

  test("anyone reads the community, and its pages that post need a sign in", () => {
    equal(isPublic("/community"), true);
    equal(isPublic("/community/threads/abc"), true);
    equal(isPublic("/support"), true);
    equal(isPublic("/support/12"), true);
    equal(isPublic("/api/issues"), true);
    equal(isPublic("/community/new"), false);
    equal(isPublic("/support/new"), false);
    equal(isPublic("/support/mine"), false);
    equal(isBusiness("/b/support"), true);
  });

  test("the account page, two-factor setup and the business application need a sign in", () => {
    equal(isPublic("/account"), false);
    equal(isPublic("/account/twofactor"), false);
    equal(isPublic("/checkout/test/price_1"), false);
    equal(isPublic("/checkout/thanks"), false);
    equal(isPublic("/b"), false);
    equal(isPublic("/b/books/journal"), false);
    equal(isPublic("/pricing/other"), false);
  });

  test("the webhooks are open, and the pages beside them are not", () => {
    equal(isPublic("/billing/stripe/webhook"), true);
    equal(isPublic("/b/bank/plaid/webhook"), true);
    equal(isPublic("/b/bank/plaid"), false);
  });

  test("only /b and the pages under it are the business application", () => {
    equal(isBusiness("/b"), true);
    equal(isBusiness("/b/metrics"), true);
    equal(isBusiness("/blog"), false);
    equal(isBusiness("/account"), false);
  });

  test("staff hold the employee role, and a customer holds none", () => {
    equal(isStaff(["employee", "finance"]), true);
    equal(isStaff(["finance"]), false);
    equal(isStaff([]), false);
  });

  test("after sign in each person lands on a page their roles open", () => {
    // Today, at /b, needs the finance roles.
    equal(landingFor(["employee", "finance", "admin"]), "/b");
    equal(landingFor(["employee", "finance"]), "/b");

    // The users page needs the admin roles and not finance.
    equal(landingFor(["employee", "admin"]), "/b/users");

    // The employee role alone opens the support tracker's issues.
    equal(landingFor(["employee"]), "/b/support");
    equal(landingFor(["finance"]), "/account");
    equal(landingFor([]), "/account");
  });

  test("after sign in an investor lands on the investor reports, which need a sign in", () => {
    equal(landingFor(["investor"]), "/investors");
    equal(isPublic("/investors"), false);
    equal(isPublic("/investors/reports/abc"), false);
    equal(isBusiness("/investors"), false);
  });
});
