import { test, equal } from "@elements/app";
import { PriceInterval, planChoices } from "@elements/billing/models";
import type { PlanForSale } from "@elements/billing/models";
import type { ThreadSummary } from "@elements/community-discuss/models";
import { homePlans, homeThreads } from "./blocks";

/* The names of an object's fields, in order: "id,title". */
function keysOf(value: object): string {
  return Object.keys(value).sort().join();
}

function plan(name: string, interval: PriceInterval, amountCents: number): PlanForSale {
  return {
    priceId: `${name}-${interval}`,
    productId: name,
    name,
    description: `About ${name}`,
    features: [`${name} feature`],
    amountCents,
    currency: "USD",
    interval,
    trialDays: 14,
  };
}

const THREAD: ThreadSummary = {
  id: "00000000-0000-7000-8000-000000000001",
  createdAt: new Date("2026-12-01T10:00:00Z"),
  categoryId: "00000000-0000-7000-8000-000000000002",
  categoryName: "Quoting",
  categorySlug: "quoting",
  authorUserId: "00000000-0000-7000-8000-000000000003",
  title: "Setup time on a second operation",
  pinned: false,
  locked: false,
  removedAt: null,
  lastActivityAt: new Date("2026-12-02T10:00:00Z"),
  replyCount: 3,
  lastReplyUserId: "00000000-0000-7000-8000-000000000004",
};

test("the home page's blocks", () => {
  test("a plan holds the four fields its row draws and no other", () => {
    const plans = homePlans(
      planChoices([
        plan("Starter", PriceInterval.Month, 9900),
        plan("Starter", PriceInterval.Year, 99000),
        plan("Yearly", PriceInterval.Year, 250050),
      ]),
    );

    equal(plans.map(keysOf), ["description,each,name,price", "description,each,name,price"]);

    equal(plans, [
      { name: "Starter", description: "About Starter", price: "$99", each: "month" },
      { name: "Yearly", description: "About Yearly", price: "$2,500.50", each: "year" },
    ]);
  });

  test("a thread holds the four fields its row draws and no other", () => {
    const threads = homeThreads([THREAD]);

    equal(threads.map(keysOf), ["categoryName,id,replyCount,title"]);
    equal(JSON.stringify(threads).includes(THREAD.authorUserId), false);
    equal(JSON.stringify(threads).includes(THREAD.lastReplyUserId!), false);
  });
});
