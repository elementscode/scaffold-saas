import { Request, Response } from "@elements/app";
import load from "@elements/billing/pages/my-subscription";
import * as auth from "@elements/auth";
import { currentViewer } from "#app/shared/viewer";
import html from "./template";

/*
 * The customer's own page: billing's subscription page, with the plan, its
 * seats, its buttons and the last payments, and under it the security of
 * the account. The heading is the person's name, because the page is the
 * whole account and not the subscription alone.
 */
export default function route(req: Request, res: Response) {
  const user = auth.requireUser();

  return new html({
    viewer: currentViewer(),
    email: user.email,
    data: { ...load(req, res), title: user.name || "Your Account", quantityLabel: "Seats", unit: "seat" },
  });
}
