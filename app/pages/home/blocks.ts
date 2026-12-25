import type { PlanChoice } from "@elements/billing/models";
import type { ThreadSummary } from "@elements/community-discuss/models";
import { money, offerFor } from "#app/shared/plans";

/*
 * What the home page's blocks hold of billing's plans and of the
 * discussions' threads. The home page is open to anyone, so each function
 * copies the fields its block draws by name, and a field added to a plan or
 * to a thread later does not reach a visitor's browser.
 */

/** A plan as a row of the home page's plans draws it. */
export interface HomePlan {
  name: string;
  description: string | null;

  /** The monthly price as "$299", or the yearly one for a plan with no monthly price. */
  price: string;

  /** What the price is for each of: "month", or "year" for a plan with no monthly price. */
  each: "month" | "year";
}

/** A thread as a row of the home page's community block draws it. */
export interface HomeThread {
  /** For the link to the thread's page. */
  id: string;
  title: string;
  categoryName: string;
  replyCount: number;
}

/** The rows of the home page's plans, from what billing's planChoices returns. */
export function homePlans(choices: PlanChoice[]): HomePlan[] {
  return choices.map((choice) => {
    const offer = offerFor(choice, false);

    return {
      name: choice.name,
      description: choice.description,
      price: offer ? money(offer.amountCents, offer.currency) : "",
      each: choice.monthly ? "month" : "year",
    };
  });
}

/** The rows of the home page's community block, from what the discussions' listThreads returns. */
export function homeThreads(threads: ThreadSummary[]): HomeThread[] {
  return threads.map((thread) => {
    return {
      id: thread.id,
      title: thread.title,
      categoryName: thread.categoryName,
      replyCount: thread.replyCount,
    };
  });
}
