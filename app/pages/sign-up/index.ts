import { Request, Response, redirect } from "@elements/app";
import load from "@elements/auth-password/pages/sign-up";
import { afterSignIn, chosenPlan } from "#app/shared/checkout";
import { shellFor } from "#app/shared/shell";
import html from "./template";

/*
 * The sign-up page. A person who chose a plan arrives with it in the
 * address, as ?plan=<price>. The page shows that plan above the form, and
 * the new account goes on to the plan's subscribe page.
 */
export default function route(req: Request, res: Response) {
  const plan = chosenPlan(req);
  const after = afterSignIn(req);
  const data = load(req, res);

  // A person who is already signed in goes where a sign in ends, which is
  // the subscribe page of the plan when the address names one.
  if (data.signedIn) {
    redirect(after);

    return;
  }

  return new html({
    shell: shellFor(req),
    data,
    plan,
    after,
  });
}
