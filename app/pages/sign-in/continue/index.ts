import { Request, Response, redirect } from "@elements/app";
import * as auth from "@elements/auth";
import { landingFor } from "#app/shared/routes";

/*
 * Where a sign in or sign up ends when the person chose no plan. The
 * password and two-factor pages send a person here, and this route sends
 * them on to the first page their roles open: staff to the business
 * application, an investor to the reports and a customer to their account.
 */
export default function route(req: Request, res: Response) {
  const user = auth.currentUser();

  if (!user) {
    redirect("/signin");

    return;
  }

  redirect(landingFor(user.roles));
}
