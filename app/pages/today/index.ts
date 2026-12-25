import { Request, Response } from "@elements/app";
import { requireFinance } from "#app/shared/guard";
import { shellFor } from "#app/shared/shell";
import html from "./template";
import { todayData } from "./today";

export default function route(req: Request, res: Response) {
  requireFinance();

  return new html({
    shell: shellFor(req),
    data: todayData(),
  });
}
