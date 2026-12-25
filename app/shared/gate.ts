import { Request, Response, session } from "@elements/app";
import { ROUTES } from "#app/routes";
import { requireEmployee } from "./guard";
import { isBusiness, isPublic } from "./routes";

/**
 * The path of a request as the router matches it. The router matches
 * `req.parsedUrl`, in which "//b" and "/x/../b" are already "/b", so the
 * middleware and the router read one address. A slash at the end is
 * dropped, because "/b/" reaches the handler of "/b".
 *
 * @server
 */
export function pathOf(req: Request): string {
  const path = req.parsedUrl.pathname;
  let end = path.length;

  while (end > 1 && path.charCodeAt(end - 1) === 47) {
    end -= 1;
  }

  return path.slice(0, end);
}

/* The longest path the middleware reads. */
const LONGEST = 2048;

/*
 * A path with its escapes decoded, "\" read as "/", repeated slashes read
 * as one and capitals read as small letters. A path that is under /b only
 * when read this way reaches no page, and it is still asked for the
 * employee role. Only the path as the router matches it is ever looked up
 * in the list of public pages.
 */
function loosely(path: string): string {
  let decoded = path;

  try {
    decoded = decodeURIComponent(path);
  } catch {
    // A path with a broken escape is read as it was sent.
  }

  return decoded.replace(/\\/g, "/").replace(/\/+/g, "/").toLowerCase();
}

/*
 * True when a route's address matches a path: each part is the same, a
 * part written ":name" matches any part that is not empty, and a package's
 * router, written with "/*" at the end, matches every path under it.
 */
function routeMatches(route: string, path: string): boolean {
  const mounted = route.endsWith("/*");
  const wanted = (mounted ? route.slice(0, -2) : route).split("/");
  const given = path.split("/");

  if (mounted ? given.length < wanted.length : given.length !== wanted.length) {
    return false;
  }

  return wanted.every((part, at) => (part.startsWith(":") ? given[at] !== "" : part === given[at]));
}

/**
 * True when a route of app/routes.ts answers a path. A path no route
 * answers is the router's to refuse, with the 404 page.
 *
 * @server
 */
export function isRouted(path: string): boolean {
  return ROUTES.some((route) => routeMatches(route.path, path));
}

/**
 * The app's middleware: who may open what. The pages of the customer site
 * are open to anyone. Every other page needs a signed-in user, and a person
 * who is not signed in is sent to sign in. The business application under
 * /b also needs the employee role, so a customer who opens it gets the 403
 * page. An address outside /b that no route answers is passed on, and the
 * router answers it with the 404 page for everyone, signed in or not.
 *
 * It sends a visitor to the right page. It is not the check: every page
 * that is not open to anyone checks its own roles in its own route, and
 * app/routes.test.ts calls each one without this middleware.
 *
 * @server
 */
export function gate(req: Request, res: Response, next: () => unknown): void {
  const path = pathOf(req);

  // No page has a path this long. One that is longer is never public and is
  // asked for the employee role without being read further.
  const long = path.length > LONGEST;

  if (!long && isPublic(path)) {
    next();

    return;
  }

  // Every address under /b is the business application's, whether a route
  // answers it or not, and so is a path too long to read.
  const business = long || isBusiness(path) || isBusiness(loosely(path));

  // No route answers the address, read as it was sent or loosely: nothing
  // is guarded there, and the router answers with the 404 page.
  if (!business && !isRouted(path) && !isRouted(loosely(path))) {
    next();

    return;
  }

  if (!session.isLoggedIn()) {
    res.redirect("/signin", 302);

    return;
  }

  if (business) {
    requireEmployee();
  }

  next();
}
