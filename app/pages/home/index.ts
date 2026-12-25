import { Request, Response } from "@elements/app";
import * as billing from "@elements/billing";
import { planChoices } from "@elements/billing/models";
import * as billingStripe from "@elements/billing-stripe";
import * as discuss from "@elements/community-discuss";
import { sharedTrialDays } from "#app/shared/plans";
import { currentViewer } from "#app/shared/viewer";
import { homePlans, homeThreads } from "./blocks";
import html from "./template";

/** How many threads the home page lists. */
const THREADS = 5;

/*
 * The home page. What it says about the trial is read from billing: the
 * trial every plan's product has, and whether Stripe takes a card to start
 * it, which is so only with a Stripe key.
 */
export default function route(req: Request, res: Response) {
  const plans = billing.listPlans();

  return new html({
    viewer: currentViewer(),
    choices: homePlans(planChoices(plans)),
    trialDays: sharedTrialDays(plans),
    card: billingStripe.isConfigured(),
    threads: homeThreads(discuss.listThreads({ pageSize: THREADS })),
  });
}
