import type { PlanChoice, PlanForSale } from "@elements/billing/models";
import { PriceInterval } from "@elements/billing/models";

/*
 * What the pricing page, the home page and the sign-up page say about the
 * plans billing sells. Billing's planChoices gives one PlanChoice for each
 * product, with its price by the month and by the year, cheapest first.
 */

/**
 * The trial every plan starts with, in days: the trialDays of the plans'
 * products when every plan has the same one, which the owner sets on the
 * business application's products page. null when a plan has no trial,
 * when two plans differ and when no plan is sold. The home page says
 * "Every plan starts with a 14 day trial" only when this is a number.
 */
export function sharedTrialDays(plans: PlanForSale[]): number | null {
  const days = plans[0]?.trialDays ?? null;

  return plans.every((plan) => plan.trialDays === days) ? days : null;
}

/**
 * The product the pricing page marks as the usual choice: the middle one,
 * which for three plans is the second. null for fewer than three.
 */
export function recommendedProductId(choices: PlanChoice[]): string | null {
  return choices.length > 2 ? choices[Math.floor(choices.length / 2)].productId : null;
}

/** Every price of the plans page's columns, as billing's listPlans gives them. */
export function plansOf(choices: PlanChoice[]): PlanForSale[] {
  const plans: PlanForSale[] = [];

  for (const choice of choices) {
    if (choice.monthly) {
      plans.push(choice.monthly);
    }

    if (choice.yearly) {
      plans.push(choice.yearly);
    }
  }

  return plans;
}

/** The price a column shows: the yearly one when it is asked for and exists, or else the other. */
export function offerFor(choice: PlanChoice, yearly: boolean): PlanForSale | null {
  return yearly ? choice.yearly ?? choice.monthly : choice.monthly ?? choice.yearly;
}

/**
 * The plan a person chose on the pricing page, in the words the sign-up and
 * sign-in pages show while that person makes an account. Its name, price and
 * interval are billing's, and so is its trial, which is the product's.
 */
export interface ChosenPlanData {
  priceId: string;
  productId: string;

  /** "Team". */
  name: string;

  /** "$299 a seat, each month". */
  price: string;

  /** "month" or "year": which price the pricing page shows when the person goes back to it. */
  interval: string;

  /** The days of trial a subscription to the plan starts with, or null for none. */
  trialDays: number | null;

  /** True when Stripe takes the payment: the buyer enters a card at Stripe before the trial starts. */
  card: boolean;
}

/**
 * What the sign-up and sign-in forms say under their button to a person who
 * chose a plan that Stripe takes the payment for: which page is next, and
 * how to pay nothing when the plan starts with a trial. "" with no Stripe
 * key, when the next page is billing's test checkout and no card is asked
 * for.
 */
export function nextIsStripe(plan: ChosenPlanData): string {
  if (!plan.card) {
    return "";
  }

  return plan.trialDays === null
    ? "Next you enter your card at Stripe."
    : "Next you enter your card at Stripe. Cancel from your account before the trial ends and the card is not charged.";
}

/**
 * The sentence the home page and the pricing page say after the length of
 * the trial: how the trial starts and how to pay nothing. card is true when
 * Stripe takes the payment. With no Stripe key billing's test checkout
 * starts the trial and asks for no card.
 */
export function trialTerms(card: boolean): string {
  return card
    ? "You enter a card at Stripe to start the trial, and you can cancel from your account before the trial ends."
    : "You start the trial with no card, and you can cancel from your account before the trial ends.";
}

/** The pricing page showing the prices of an interval, "month" or "year". */
export function pricingPath(interval: string): string {
  return `/pricing?interval=${encodeURIComponent(interval)}`;
}

/**
 * The sentences under the heading of the pricing page and of the home
 * page's plans: what a price is for, and the trial when every plan starts
 * with the same one.
 */
export function priceIntro(choices: PlanChoice[], card: boolean): string {
  const days = sharedTrialDays(plansOf(choices));
  const seat = "SaaS is priced by the estimator seat.";

  return days === null ? seat : `${seat} Every plan starts with a ${days} day trial. ${trialTerms(card)}`;
}

/**
 * The subscribe page for a price and a number of seats, where a person
 * confirms the plan and goes on to pay.
 */
export function subscribePath(priceId: string, seats: number = 1): string {
  const path = `/subscribe/${encodeURIComponent(priceId)}`;

  return seats > 1 ? `${path}?quantity=${seats}` : path;
}

/** The sign-up page for a person who chose a price and a number of seats. */
export function signUpPath(priceId: string, seats: number = 1): string {
  const path = `/signup?plan=${encodeURIComponent(priceId)}`;

  return seats > 1 ? `${path}&quantity=${seats}` : path;
}

/** "$299", or "$299.50" for an amount with cents. */
export function money(cents: number, currency: string): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);
}

/**
 * The plan with this price among the plans billing sells, or null when the
 * id is "" or is not a price for sale. An address can carry any text as its
 * plan, so every page that reads one finds it here first.
 */
export function chosenPlanOf(plans: PlanForSale[], priceId: string, card: boolean): ChosenPlanData | null {
  const plan = plans.find((each) => each.priceId === priceId);

  if (!plan) {
    return null;
  }

  const interval = plan.interval === PriceInterval.Year ? "year" : "month";

  return {
    priceId: plan.priceId,
    productId: plan.productId,
    name: plan.name,
    price: `${money(plan.amountCents, plan.currency)} a seat, each ${interval}`,
    interval,
    trialDays: plan.trialDays,
    card,
  };
}
