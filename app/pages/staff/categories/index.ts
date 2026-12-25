import { Request, Response } from "@elements/app";
import load from "@elements/community-discuss/pages/categories";
import { requireEmployee } from "#app/shared/guard";
import { shellFor } from "#app/shared/shell";
import html from "./template";

export default function route(req: Request, res: Response) {
  requireEmployee();

  return new html({
    shell: shellFor(req),

    // The page's title and heading are the name the sidebar gives the page.
    data: { ...load(req, res), title: "Discussion Categories" },
  });
}
