import { Request, Response } from "@elements/app";
import * as billingStripe from "@elements/billing-stripe";
import load from "@elements/billing/pages/plans";
import { priceIntro, recommendedProductId } from "#app/shared/plans";
import { currentViewer } from "#app/shared/viewer";
import html from "./template";

/*
 * The pricing page: billing's plans page, so a product, a price or a trial
 * changed on the business application's products page changes this page.
 * Each plan's button leads to billing's subscribe page for its price.
 * ?interval=year in the address shows the yearly prices.
 *
 * The route sets what billing leaves to the app: the page's name, the
 * sentences under it, that a price is for a seat, and the recommended
 * plan, which is the middle one of three.
 */
export default function route(req: Request, res: Response) {
  const data = load(req, res);

  return new html({
    viewer: currentViewer(),
    data: {
      ...data,
      title: "Pricing",
      intro: priceIntro(data.choices, billingStripe.isConfigured()),
      unit: "seat",
      recommendedProductId: recommendedProductId(data.choices),
    },
  });
}
