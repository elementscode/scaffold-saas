import { Request, Response } from "@elements/app";
import load from "@elements/investor-reports/pages/investor-home";
import { requireInvestor } from "#app/shared/guard";
import { currentViewer } from "#app/shared/viewer";
import html from "./template";

/* The investor's home. The package's load lets finance read too, and this
   page is the investor's own, so it also asks for the investor role. */
export default function route(req: Request, res: Response) {
  requireInvestor();

  return new html({
    viewer: currentViewer(),
    data: load(req, res),
  });
}
