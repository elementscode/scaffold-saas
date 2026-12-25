import { test, equal } from "@elements/app";
import type { Plan } from "@elements/billing";
import { PriceInterval, SubscriptionStatus } from "@elements/billing/models";
import * as auth from "@elements/auth";
import { deliverPlan, workspaceOf } from "./delivery";

function planOf(productName: string, quantity: number): Plan {
  return {
    subscriptionId: "",
    customerId: "",
    productId: "",
    productName,
    priceId: "",
    amountCents: 29900,
    currency: "USD",
    interval: PriceInterval.Month,
    quantity,
    status: SubscriptionStatus.Active,
    vendor: null,
    startedAt: new Date(),
    trialEndsAt: null,
    currentPeriodEndsAt: null,
    canceledAt: null,
  };
}

test("delivering a plan", () => {
  const user = auth.createUser({ email: "buyer@delivery.example.com", name: "Buyer", roles: [] });

  test("a customer with no plan has no workspace", () => {
    equal(workspaceOf(user.id), undefined);
  });

  test("a plan that starts unlocks a workspace with the plan's seats", () => {
    deliverPlan({ userId: user.id, previous: null, current: planOf("Team", 3) });

    equal(workspaceOf(user.id), { userId: user.id, planName: "Team", seats: 3 });
  });

  test("a plan that changes changes the workspace, and one that stops removes it", () => {
    deliverPlan({ userId: user.id, previous: null, current: planOf("Team", 3) });
    deliverPlan({ userId: user.id, previous: planOf("Team", 3), current: planOf("Business", 5) });

    equal(workspaceOf(user.id), { userId: user.id, planName: "Business", seats: 5 });

    deliverPlan({ userId: user.id, previous: planOf("Business", 5), current: null });

    equal(workspaceOf(user.id), undefined);
  });
});
