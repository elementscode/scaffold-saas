import { Request, Response } from "@elements/app";
import load from "@elements/auth-two-factor/pages/two-factor";
import { afterSignIn } from "#app/shared/checkout";
import { shellFor } from "#app/shared/shell";
import html from "./template";

/*
 * The code page. A person who chose a plan and signs in with two-factor
 * arrives with the plan in the address, as the sign-in page had it, and
 * goes on to the plan's subscribe page.
 */
export default function route(req: Request, res: Response) {
  return new html({
    shell: shellFor(req),
    data: load(req, res),
    after: afterSignIn(req),
  });
}
