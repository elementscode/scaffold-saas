import { Request, Response, isDeployMachine, redirect } from "@elements/app";
import load from "@elements/auth-password/pages/sign-in";
import { afterSignIn, chosenPlan } from "#app/shared/checkout";
import { shellFor } from "#app/shared/shell";
import config from "#config";
import { demoCard } from "#app/demo/users";
import html from "./template";

export default function route(req: Request, res: Response) {
  // A person who chose a plan and has an account arrives with the plan in
  // the address, as ?plan=<price>. The page shows it above the form, and
  // the sign in goes on to the plan's subscribe page.
  const plan = chosenPlan(req);
  const after = afterSignIn(req);
  const data = load(req, res);

  // A person who is already signed in goes where a sign in ends.
  if (data.signedIn) {
    redirect(after);

    return;
  }

  // The chart of accounts, the demo users and the demo company are rows the
  // migrations in app/migrations insert. The card that lists the demo users
  // is drawn on a local machine only.
  const demo = demoCard(config.demo.enabled, isDeployMachine());

  return new html({
    shell: shellFor(req),
    data,
    plan,
    after,
    demoUsers: demo.users,
    demoPassword: demo.password,
  });
}
