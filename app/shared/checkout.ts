import { Request, getAppUrl } from "@elements/app";
import * as billing from "@elements/billing";
import type { CheckoutRequest } from "@elements/billing/models";
import * as billingStripe from "@elements/billing-stripe";
import { ChosenPlanData, chosenPlanOf, subscribePath } from "./plans";

/*
 * Buying a plan. A plan button of the pricing page opens billing's
 * subscribe page at /subscribe/<price>. A person who is not signed in is
 * sent from there to the sign-up page with the price in the address, as
 * ?plan=<price>, and comes back to /subscribe/<price> once they have an
 * account. From there billing goes on to Stripe Checkout, or to its own
 * test checkout at /checkout/test/<price> when the app has no Stripe key.
 * Stripe sends the buyer back to /checkout/thanks, or to /subscribe/<price>
 * when they leave without paying.
 */

/* The route that sends a person who signed in to their home page. */
const CONTINUE = "/signin/continue";

/* The seats an address asks for, as ?quantity=<n>, or 1. */
function seatsOf(req: Request): number {
  const seats = Math.floor(Number(req.query?.quantity ?? 1));

  return seats >= 1 && seats <= 9999 ? seats : 1;
}

/**
 * The plan named by ?plan=<price> in a page's address, or null when the
 * address names none or names a price that is not for sale.
 *
 * @server
 */
export function chosenPlan(req: Request): ChosenPlanData | null {
  return chosenPlanOf(billing.listPlans(), String(req.query?.plan ?? ""), billingStripe.isConfigured());
}

/**
 * Where a sign in or a sign up ends for the sign-up page, the sign-in page
 * and the code page. With a plan in the page's address, as ?plan=<price>
 * and ?quantity=<seats>, it is the plan's subscribe page with the same
 * seats. The plan is in the address and nowhere else, so it outlasts a
 * refused form and a reload. With no plan it is /signin/continue, which
 * sends each person to their home page.
 *
 * @server
 */
export function afterSignIn(req: Request): string {
  const choice = chosenPlan(req);

  return choice ? subscribePath(choice.priceId, seatsOf(req)) : CONTINUE;
}

/**
 * The address of a Stripe Checkout session for what the subscribe page
 * asked for, with the trial billing passes: the trialDays of the plan's
 * product, or none for a buyer who has had that trial. Billing's checkout
 * hook is this function when the app has a Stripe key. Stripe sends a buyer
 * who paid to the route /checkout/thanks, and one who left without paying
 * back to the subscribe page for the same price and seats.
 *
 * @server
 */
export async function stripeCheckout(request: CheckoutRequest): Promise<string> {
  return await billingStripe.checkout({
    userId: request.userId,
    email: request.email ?? "",
    priceId: request.priceId,
    quantity: request.quantity,
    trialDays: request.trialDays,
    successUrl: `${getAppUrl()}/checkout/thanks`,
    cancelUrl: `${getAppUrl()}${subscribePath(request.priceId, request.quantity)}`,
  });
}

/**
 * The address of Stripe's billing portal for a user, where they change the
 * plan or the card, read invoices and cancel, or null for a customer Stripe
 * does not know, such as the demo customer. Billing's manageUrl hook is
 * this function when the app has a Stripe key, and Stripe sends the
 * customer back to the account page, the route /account.
 *
 * @server
 */
export async function portalAddress(userId: string): Promise<string | null> {
  try {
    return await billingStripe.portalUrl(userId, `${getAppUrl()}/account`);
  } catch (error) {
    const known = error instanceof billingStripe.NoStripeCustomerError || error instanceof billingStripe.StripeError;

    if (!known) {
      throw error;
    }

    return null;
  }
}

/**
 * Asks Stripe whether a checkout session was finished, and has billing
 * record its subscription and payment. A local app has no webhook, so the
 * page Stripe sends the buyer back to calls this. It is false for a session
 * that was not finished and when the app has no Stripe key. Billing records
 * a session once, so a reload of that page records nothing a second time.
 *
 * @server
 */
export async function confirmPurchase(sessionId: string): Promise<boolean> {
  if (sessionId === "" || !billingStripe.isConfigured()) {
    return false;
  }

  return await billingStripe.confirmCheckout(sessionId);
}
