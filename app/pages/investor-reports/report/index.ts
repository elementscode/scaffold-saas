import { Request, Response } from "@elements/app";
import load from "@elements/investor-reports/pages/report";
import { requireFinance } from "#app/shared/guard";
import { shellFor } from "#app/shared/shell";
import html from "./template";

/* One report as finance writes it. The package's load lets an investor read
   too, and an investor reads at /investors, so this page asks for the
   finance roles itself. */
export default function route(req: Request, res: Response) {
  requireFinance();

  return new html({
    shell: shellFor(req),
    data: load(req, res),
  });
}
