import { Request, Response } from "@elements/app";
import load from "@elements/investor-reports/pages/report";
import { requireInvestor } from "#app/shared/guard";
import { currentViewer } from "#app/shared/viewer";
import html from "./template";

/* One report as an investor reads it. The package's load lets finance read
   too, and this page is the investor's own, so it also asks for the
   investor role. */
export default function route(req: Request, res: Response) {
  requireInvestor();

  return new html({
    viewer: currentViewer(),
    data: load(req, res),
  });
}
