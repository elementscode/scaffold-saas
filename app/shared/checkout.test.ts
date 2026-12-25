import { Request, test, equal } from "@elements/app";
import config from "#config";
import * as billing from "@elements/billing";
import { PriceInterval } from "@elements/billing/models";
import * as billingStripe from "@elements/billing-stripe";
import type { StripeRequest, StripeResponse } from "@elements/billing-stripe/models";
import * as auth from "@elements/auth";
import { afterSignIn, chosenPlan, confirmPurchase, portalAddress, stripeCheckout } from "./checkout";
import { workspaceOf } from "./delivery";
import { signUpPath, subscribePath } from "./plans";

/* The address Stripe gives for a customer's billing portal. */
const PORTAL_URL = "https://billing.stripe.com/p/session/test_portal";

/*
 * Buying a plan, against recorded Stripe answers in place of the network.
 * Each test sets billing-stripe up with a stand-in for Stripe and puts the
 * app's own setup back when it ends.
 */

/* A day far in the future, in seconds, as Stripe gives a time. */
const TRIAL_END = 4102444800;

/* What Stripe answers for each request of one finished checkout of the Team plan. */
function recordedStripe(billingPriceId: string): Record<string, unknown> {
  const customer = { id: "cus_T1", created: 1700000000, email: "buyer@example.com", name: "Buyer", metadata: {} };
  const product = { id: "prod_T1", created: 1700000100, name: "Team", active: true };

  const price = {
    id: "price_T1",
    created: 1700000200,
    product: "prod_T1",
    unit_amount: 29900,
    currency: "usd",
    active: true,
    recurring: { interval: "month" },
  };

  const subscription = {
    id: "sub_T1",
    created: 1700000300,
    customer: "cus_T1",
    status: "trialing",
    start_date: 1700000300,
    trial_end: TRIAL_END,
    current_period_end: TRIAL_END,
    canceled_at: null,
    ended_at: null,
    metadata: { billingPriceId },
    items: { data: [{ price, quantity: 2 }] },
  };

  const session = {
    id: "cs_test_done",
    url: null,
    status: "complete",
    client_reference_id: null,
    customer: "cus_T1",
    subscription: "sub_T1",
    payment_intent: null,
    invoice: null,
  };

  return {
    "POST /v1/products": product,
    "POST /v1/prices": price,
    "POST /v1/customers": customer,
    "POST /v1/checkout/sessions": { id: "cs_test_done", url: "https://checkout.stripe.com/c/pay/cs_test_done" },
    "POST /v1/billing_portal/sessions": { id: "bps_test_1", url: PORTAL_URL },
    "GET /v1/customers/cus_T1": customer,
    "GET /v1/products/prod_T1": product,
    "GET /v1/subscriptions/sub_T1": subscription,
    "GET /v1/checkout/sessions/cs_test_done": session,
    "GET /v1/checkout/sessions/cs_test_open": { ...session, id: "cs_test_open", status: "open", subscription: null },
  };
}

/* Sets billing-stripe up with a key and a stand-in for Stripe, and returns the requests it was sent. */
function connectRecordedStripe(billingPriceId: string): string[] {
  const answers = recordedStripe(billingPriceId);
  const calls: string[] = [];

  async function fetch(url: string, request: StripeRequest): Promise<StripeResponse> {
    const path = url.replace("https://api.stripe.com", "").split("?")[0];
    const body = answers[`${request.method} ${path}`];

    calls.push(`${request.method} ${path} ${decodeURIComponent(request.body ?? "")}`);

    return {
      status: body ? 200 : 404,
      headers: { get: () => null },
      json: async () => body ?? { error: { message: `No such object: ${path}` } },
    };
  }

  billingStripe.configure({ ...config.billingStripe, secretKey: "sk_test_recorded" }, { fetch });

  return calls;
}

function restoreSetup(): void {
  billingStripe.configure(config.billingStripe);
}

function teamPrice(): string {
  const product = billing.upsertProduct({ name: "Team", description: "For a shop.", features: ["Approval"], trialDays: 14 });

  return billing.upsertPrice({ productId: product.id, amountCents: 29900, interval: PriceInterval.Month }).id;
}

/* What billing's checkout hook is called with for a buyer, a price and a number of seats. */
function requestOf(buyer: { id: string; email: string }, priceId: string, quantity: number = 1) {
  return { userId: buyer.id, email: buyer.email, priceId, quantity, trialDays: 14 };
}

test("buying a plan", () => {
  test("with no Stripe key no purchase is confirmed", async () => {
    billingStripe.configure({ ...config.billingStripe, secretKey: "" });

    equal(await confirmPurchase("cs_test_done"), false);

    restoreSetup();
  });

  test("the subscribe page is sent to Stripe Checkout with the 14 day trial, the seats and this app's return pages", async () => {
    const buyer = auth.createUser({ email: "buyer@example.com", name: "Buyer", roles: [] });
    const priceId = teamPrice();
    const calls = connectRecordedStripe(priceId);

    equal(await stripeCheckout(requestOf(buyer, priceId, 3)), "https://checkout.stripe.com/c/pay/cs_test_done");

    const session = calls.find((call) => call.startsWith("POST /v1/checkout/sessions")) ?? "";

    equal(session.includes("subscription_data[trial_period_days]=14"), true);
    equal(session.includes("line_items[0][quantity]=3"), true);
    equal(session.includes("/checkout/thanks"), true);
    equal(session.includes(`/subscribe/${priceId}?quantity=3`), true);

    restoreSetup();
  });

  test("a finished checkout starts the plan and delivers its seats", async () => {
    const buyer = auth.createUser({ email: "buyer@example.com", name: "Buyer", roles: [] });
    const priceId = teamPrice();

    connectRecordedStripe(priceId);
    await stripeCheckout(requestOf(buyer, priceId));

    equal(await confirmPurchase("cs_test_open"), false);
    equal(await billing.currentPlan(buyer.id), null);
    equal(workspaceOf(buyer.id), undefined);

    equal(await confirmPurchase("cs_test_done"), true);

    const plan = await billing.currentPlan(buyer.id);

    equal(plan?.productName, "Team");
    equal(plan?.quantity, 2);
    equal(workspaceOf(buyer.id), { userId: buyer.id, planName: "Team", seats: 2 });

    restoreSetup();
  });

  test("a customer who bought through Stripe manages the plan in Stripe's billing portal", async () => {
    const buyer = auth.createUser({ email: "buyer@example.com", name: "Buyer", roles: [] });
    const priceId = teamPrice();

    connectRecordedStripe(priceId);
    await stripeCheckout(requestOf(buyer, priceId));
    await confirmPurchase("cs_test_done");

    equal(await portalAddress(buyer.id), PORTAL_URL);

    restoreSetup();
  });

  test("a customer Stripe does not know has no billing portal", async () => {
    const stranger = auth.createUser({ email: "stranger@example.com", name: "Stranger", roles: [] });

    connectRecordedStripe(teamPrice());

    equal(await portalAddress(stranger.id), null);

    restoreSetup();
  });

  // The tests of this file change billing-stripe's setup, which every test
  // of the app shares, so they are one group and run one after the other.
  test("the plan a person chose", carriedPlanTests);
});

/* A request as a page's route receives it, with a query string. */
function requestWith(query: Record<string, string>): Request {
  return { query } as unknown as Request;
}

function carriedPlanTests(): void {
  test("is shown on the sign-up page, and the new account goes on to its subscribe page", () => {
    const priceId = teamPrice();
    const plan = chosenPlan(requestWith({ plan: priceId }));

    equal(plan?.name, "Team");
    equal(plan?.price, "$299 a seat, each month");
    equal(plan?.trialDays, 14);
    equal(afterSignIn(requestWith({ plan: priceId })), `/subscribe/${priceId}`);
  });

  test("keeps the seats the subscribe page was asked for", () => {
    const priceId = teamPrice();

    equal(signUpPath(priceId, 4), `/signup?plan=${priceId}&quantity=4`);
    equal(afterSignIn(requestWith({ plan: priceId, quantity: "4" })), subscribePath(priceId, 4));
    equal(subscribePath(priceId, 4), `/subscribe/${priceId}?quantity=4`);
  });

  test("with no plan in the address a sign in ends on the route that sends each person home", () => {
    equal(afterSignIn(requestWith({})), "/signin/continue");
    equal(afterSignIn(requestWith({ quantity: "4" })), "/signin/continue");
  });

  test("is nothing when the address names a price that is not for sale", () => {
    equal(chosenPlan(requestWith({ plan: "not-a-price" })), null);
    equal(chosenPlan(requestWith({})), null);
    equal(afterSignIn(requestWith({ plan: "not-a-price" })), "/signin/continue");
  });
}
