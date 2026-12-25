import { ForbiddenError, Request, Response, test, equal } from "@elements/app";
import * as auth from "@elements/auth";
import * as billing from "@elements/billing";
import { PriceInterval, SubscriptionStatus, TEST_VENDOR } from "@elements/billing/models";
import loadAccount from "@elements/billing/pages/my-subscription";
import loadSubscribe from "@elements/billing/pages/subscribe";
import { workspaceOf } from "./delivery";

/*
 * A customer changes their own plan or seats on the account page only
 * while nobody is charged for it: on a development machine with no payment
 * vendor, where billing's test checkout stands in for Stripe. A
 * subscription no vendor bills, which is one staff gave (vendor null) or
 * one the test checkout made (vendor "test"), moves with no payment, so on
 * a deploy machine the customer's switch is refused and staff make the
 * change. These run the app's own setup, as a request does.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/* Runs a call as a deploy machine, which Elements marks in the environment. */
async function onDeployMachine(call: () => Promise<void>): Promise<void> {
  const before = process.env.ELEMENTS_DEPLOY_MACHINE;

  process.env.ELEMENTS_DEPLOY_MACHINE = "1";

  try {
    await call();
  } finally {
    if (before === undefined) {
      delete process.env.ELEMENTS_DEPLOY_MACHINE;
    } else {
      process.env.ELEMENTS_DEPLOY_MACHINE = before;
    }
  }
}

/* Two prices of one product, the second the one a customer would move to. */
function prices(): { held: string; other: string } {
  const product = billing.upsertProduct({ name: "Switch Test", description: "", features: [] });
  const held = billing.upsertPrice({ productId: product.id, amountCents: 1900, interval: PriceInterval.Month }).id;
  const other = billing.upsertPrice({ productId: product.id, amountCents: 19000, interval: PriceInterval.Year }).id;

  return { held, other };
}

/* A signed-in customer with a subscription of two seats that the vendor named bills, or nobody for null. */
async function customerWith(vendor: string | null, priceId: string): Promise<string> {
  const email = `${vendor ?? "given"}@plan-switch.example.com`;
  const user = auth.createUser({ email, name: "Customer", roles: [] });
  const customer = await billing.upsertCustomer({ userId: user.id, email });

  await billing.upsertSubscription({
    customerId: customer.id,
    priceId,
    quantity: 2,
    status: SubscriptionStatus.Active,
    currentPeriodEndsAt: new Date(Date.now() + 30 * DAY_MS),
    ...(vendor === null ? {} : { vendor, vendorId: `${vendor}_plan_switch` }),
  });

  auth.signIn(user.id);

  return user.id;
}

/* The class of the error a call throws, or null when it returns. */
async function thrownBy(call: () => unknown): Promise<unknown> {
  try {
    await call();
  } catch (error) {
    return (error as object).constructor;
  }

  return null;
}

function asking(id: string): Request {
  return { url: "/", headers: {}, params: { id }, query: {} } as unknown as Request;
}

test("a customer's own plan switch", () => {
  for (const vendor of [null, TEST_VENDOR]) {
    const named = vendor === null ? "no vendor" : `the vendor "${vendor}"`;

    test(`on a deploy machine a subscription with ${named} is not switched or resumed by its customer, and neither page offers it`, async () => {
      const { held, other } = prices();
      const userId = await customerWith(vendor, held);

      await onDeployMachine(async () => {
        equal(billing.testCheckoutOpen(), false);
        equal(await thrownBy(() => billing.switchPlan(other, 2)), ForbiddenError);
        equal(await thrownBy(() => billing.switchPlan(held, 500)), ForbiddenError);
        equal(await thrownBy(() => billing.resumeOwnSubscription()), ForbiddenError);

        equal((await loadAccount(asking(""), {} as Response)).canSwitch, false);
        equal((await loadSubscribe(asking(other), {} as Response)).canSwitch, false);
      });

      // Nothing moved: the price, the seats and what the plan delivered.
      const plan = await billing.currentPlan(userId);

      equal([plan?.priceId, plan?.quantity], [held, 2]);
      equal(workspaceOf(userId)?.seats, 2);
    });
  }
});
