import { Request, Response } from "@elements/app";
import load from "@elements/community-issues/pages/issues";
import { requireEmployee } from "#app/shared/guard";
import { shellFor } from "#app/shared/shell";
import html from "./template";

/* The issues for staff to triage. The package's load is the one the
   customer site uses, which anyone may call, so this page asks for the
   employee role itself. An employee reads every issue, private ones too.
   The template's links keep each issue under /b/support. */
export default function route(req: Request, res: Response) {
  requireEmployee();

  return new html({
    shell: shellFor(req),
    data: load(req, res),
  });
}
