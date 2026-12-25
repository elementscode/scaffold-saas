import type { Request } from "@elements/app";
import * as auth from "@elements/auth";
import { Shell, shellOf } from "./site";

/**
 * The frame of a page for a request, with the name and the roles of the
 * signed-in person.
 *
 * @server
 */
export function shellFor(req: Request): Shell {
  const user = auth.currentUser();

  return shellOf(req, user ? user.name || user.email : "", user?.roles ?? []);
}
