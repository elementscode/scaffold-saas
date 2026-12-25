import { Request, Response } from "@elements/app";
import load from "@elements/billing/pages/subscribe";
import { currentViewer } from "#app/shared/viewer";
import html from "./template";

/*
 * Billing's subscribe page, where a person confirms the plan they chose on
 * the pricing page and how many seats, and goes on to pay. A plan is sold
 * by the estimator seat, so the page asks how many and writes each price
 * as "a seat, each month". Its back link leads to the pricing page.
 */
export default function route(req: Request, res: Response) {
  return new html({
    viewer: currentViewer(),
    data: { ...load(req, res), quantityLabel: "Seats", unit: "seat", backText: "Pricing" },
  });
}
