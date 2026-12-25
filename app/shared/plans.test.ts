import { test, equal } from "@elements/app";
import { PriceInterval, planChoices } from "@elements/billing/models";
import type { PlanForSale } from "@elements/billing/models";
import {
  chosenPlanOf,
  nextIsStripe,
  offerFor,
  priceIntro,
  pricingPath,
  recommendedProductId,
  sharedTrialDays,
  signUpPath,
  subscribePath,
  trialTerms,
} from "./plans";

function plan(name: string, interval: PriceInterval, amountCents: number, trialDays: number | null = 14): PlanForSale {
  return {
    priceId: `${name}-${interval}`,
    productId: name,
    name,
    description: `About ${name}`,
    features: [`${name} feature`],
    amountCents,
    currency: "USD",
    interval,
    trialDays,
  };
}

/* The plans as billing lists them: the lowest amount first. */
const PLANS = [
  plan("Starter", PriceInterval.Month, 9900),
  plan("Team", PriceInterval.Month, 29900),
  plan("Business", PriceInterval.Month, 79900),
  plan("Starter", PriceInterval.Year, 99000),
  plan("Team", PriceInterval.Year, 299000),
  plan("Business", PriceInterval.Year, 799000),
];

test("the pricing page's columns", () => {
  test("the middle column of three is the recommended one, and two columns have none", () => {
    equal(recommendedProductId(planChoices(PLANS)), "Team");
    equal(recommendedProductId(planChoices(PLANS.filter((each) => each.name !== "Business"))), null);
  });

  test("a column with no yearly price shows its monthly one", () => {
    const [starter] = planChoices([plan("Starter", PriceInterval.Month, 9900)]);

    equal(offerFor(starter, true)?.priceId, "Starter-month");
  });

  test("a chosen price is described with billing's name, price, interval and the product's trial", () => {
    equal(chosenPlanOf(PLANS, "Team-year", true), {
      priceId: "Team-year",
      productId: "Team",
      name: "Team",
      price: "$2,990 a seat, each year",
      interval: "year",
      trialDays: 14,
      card: true,
    });

    equal(chosenPlanOf(PLANS, "Starter-month", false)?.price, "$99 a seat, each month");
    equal(pricingPath("year"), "/pricing?interval=year");
  });

  test("a price that is not for sale is no choice", () => {
    equal(chosenPlanOf(PLANS, "", false), null);
    equal(chosenPlanOf(PLANS, "Enterprise-month", false), null);
  });

  test("the trial every plan starts with is the products' own, and none when two plans differ", () => {
    equal(sharedTrialDays(PLANS), 14);
    equal(sharedTrialDays([plan("Starter", PriceInterval.Month, 9900, 30)]), 30);
    equal(sharedTrialDays([...PLANS, plan("Solo", PriceInterval.Month, 4900, null)]), null);
    equal(sharedTrialDays([plan("Starter", PriceInterval.Month, 9900, null)]), null);
    equal(sharedTrialDays([]), null);
  });

  test("the pricing page says a card is entered at Stripe only when Stripe takes the payment", () => {
    equal(
      priceIntro(planChoices(PLANS), false),
      `SaaS is priced by the estimator seat. Every plan starts with a 14 day trial. ${trialTerms(false)}`,
    );
    equal(trialTerms(false).includes("Stripe"), false);
    equal(trialTerms(true).includes("card at Stripe"), true);
    equal(priceIntro(planChoices([plan("Starter", PriceInterval.Month, 9900, null)]), true), "SaaS is priced by the estimator seat.");
  });

  test("the sign-up form names Stripe as the next page only with a Stripe key", () => {
    const withKey = chosenPlanOf(PLANS, "Team-month", true);
    const noKey = chosenPlanOf(PLANS, "Team-month", false);
    const noTrial = chosenPlanOf([plan("Solo", PriceInterval.Month, 4900, null)], "Solo-month", true);

    equal(noKey ? nextIsStripe(noKey) : null, "");
    equal(withKey ? nextIsStripe(withKey).includes("before the trial ends") : null, true);
    equal(noTrial ? nextIsStripe(noTrial) : null, "Next you enter your card at Stripe.");
  });

  test("the subscribe page and the sign-up page carry the seats only when more than one is asked for", () => {
    equal(subscribePath("Team-month"), "/subscribe/Team-month");
    equal(subscribePath("Team-month", 3), "/subscribe/Team-month?quantity=3");
    equal(signUpPath("Team-month"), "/signup?plan=Team-month");
    equal(signUpPath("Team-month", 3), "/signup?plan=Team-month&quantity=3");
  });
});
