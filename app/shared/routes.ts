import { ADMIN, EMPLOYEE, FINANCE, INVESTOR } from "./access";

/*
 * The map of the app. The root of the domain is the site customers use:
 * the home page, pricing, sign up, purchase and their account. The business
 * application, which the company's own people use, is everything under /b.
 * The company's investors read its quarterly reports under /investors.
 */

/** Where the business application is mounted. */
export const BUSINESS = "/b";

/** The customer's own page. */
export const ACCOUNT = "/account";

/** Where an investor reads the company's reports. */
export const INVESTORS = "/investors";

/**
 * The pages a person can open before signing in. A path that ends with "/"
 * also opens every page under it. The three webhooks check a signature
 * instead of a session, an unsubscribe link carries a signed token, and
 * the support tracker's JSON API under /api checks the app's token.
 * /signout has no page: signing out is the rpc of app/shared/sign-out.ts.
 * It is listed so the address answers 404 for everyone.
 */
const PUBLIC = [
  "/",
  "/pricing",
  "/subscribe/",
  "/signin",
  "/signup",
  "/signout",
  "/signin/continue",
  "/password/forgot",
  "/password/reset/",
  "/signin/verify",
  "/billing/stripe/webhook",
  "/b/bank/plaid/webhook",
  "/email/hooks/sns",
  "/email/unsubscribe/",
  "/community",
  "/community/",
  "/support",
  "/support/",
  "/api/",
];

/*
 * The pages of the community that post or manage. They are under the
 * public paths above and still need a signed-in user, so a visitor who
 * presses New thread is sent to sign in.
 */
const SIGNED_IN_ONLY = [
  "/community/new",
  "/support/new",
  "/support/mine",
];

/** True for a page that needs no signed-in user. */
export function isPublic(path: string): boolean {
  if (SIGNED_IN_ONLY.includes(path)) {
    return false;
  }

  return PUBLIC.some((open) => {
    if (open !== "/" && open.endsWith("/")) {
      return path.startsWith(open);
    }

    return path === open;
  });
}

/** True for a page of the business application. */
export function isBusiness(path: string): boolean {
  return path === BUSINESS || path.startsWith(`${BUSINESS}/`);
}

/** True for a user who works at the company, as opposed to a customer. */
export function isStaff(roles: string[]): boolean {
  return EMPLOYEE.every((role) => roles.includes(role));
}

/**
 * True for a customer: an account a person made on the sign-up page, which
 * holds no role. An investor and a person who works at the company each
 * hold a role, so neither is a customer.
 */
export function isCustomer(roles: string[]): boolean {
  return roles.length === 0;
}

/** True for a user who is an outside investor. */
export function isInvestor(roles: string[]): boolean {
  return INVESTOR.every((role) => roles.includes(role));
}

/** The users page, which is the first page a person with the admin roles and not the finance roles can open. */
export const USERS = `${BUSINESS}/users`;

/** The issues of the support tracker for staff, which every person who works at the company can open. */
export const STAFF_ISSUES = `${BUSINESS}/support`;

/* True when the user holds every role of the set. */
function holds(roles: string[], required: string[]): boolean {
  return required.every((role) => roles.includes(role));
}

/**
 * Where a person lands after signing in: the first page their roles open.
 * The Today page at /b needs the
 * finance roles, so only a person who holds them lands there. A person with
 * the admin roles and not the finance roles lands on the users page, and a
 * person with the employee role alone lands on the support tracker's
 * issues. An investor lands on the investor reports. Everyone else is a
 * customer and lands on the account page, which any signed-in person can
 * open.
 */
export function landingFor(roles: string[]): string {
  if (holds(roles, FINANCE)) {
    return BUSINESS;
  }

  if (holds(roles, ADMIN)) {
    return USERS;
  }

  if (holds(roles, EMPLOYEE)) {
    return STAFF_ISSUES;
  }

  return isInvestor(roles) ? INVESTORS : ACCOUNT;
}
