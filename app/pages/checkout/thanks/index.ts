import { Request, Response, redirect } from "@elements/app";
import * as billing from "@elements/billing";
import * as auth from "@elements/auth";
import { confirmPurchase } from "#app/shared/checkout";
import { currentViewer } from "#app/shared/viewer";
import html from "./template";

/*
 * Stripe sends the buyer here after checkout, with the session's id in the
 * address. The route confirms the session with Stripe, which records the
 * plan, and sends the buyer on to their account, where the plan is shown.
 * A buyer with no plan after that sees why.
 */
export default async function route(req: Request, res: Response) {
  const user = auth.requireUser();

  await confirmPurchase(String(req.query.session_id ?? ""));

  if (await billing.currentPlan(user.id)) {
    redirect("/account");

    return;
  }

  return new html({
    viewer: currentViewer(),
  });
}
