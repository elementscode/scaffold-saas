import { Request, Response } from "@elements/app";
import load from "@elements/community-issues/pages/issue";
import { requireEmployee } from "#app/shared/guard";
import { shellFor } from "#app/shared/shell";
import html from "./template";

/* One issue for staff: its status, labels, assignee and visibility. The
   package's load is the one the customer site uses, which anyone may call,
   so this page asks for the employee role itself. */
export default function route(req: Request, res: Response) {
  requireEmployee();

  return new html({
    shell: shellFor(req),
    data: load(req, res),
  });
}
