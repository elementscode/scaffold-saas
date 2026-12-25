import { Request, Response } from "@elements/app";
import load from "@elements/billing/pages/test-checkout";
import { requireSignedIn } from "#app/shared/guard";
import { currentViewer } from "#app/shared/viewer";
import html from "./template";

/*
 * Billing's test checkout, which stands where Stripe Checkout would while
 * the app has no Stripe key. With a key the page does not exist, and load
 * throws a NotFoundError.
 */
export default function route(req: Request, res: Response) {
  requireSignedIn();

  return new html({
    viewer: currentViewer(),
    data: { ...load(req, res), quantityLabel: "Seats", unit: "seat" },
  });
}
