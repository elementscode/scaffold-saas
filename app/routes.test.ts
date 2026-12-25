import { Request, Response, Router, test, assert, equal } from "@elements/app";
import * as auth from "@elements/auth";
import { gate, isRouted } from "#app/shared/gate";
import { isPublic } from "#app/shared/routes";
import { ROUTES } from "./routes";

/*
 * Every route of the app is called here without the middleware, with nobody
 * signed in, as a customer and as an investor. A route is refused unless it
 * is in one of the lists below, so a route added to app/routes.ts with no
 * check of its own fails this file.
 */

/* The pages anyone opens. Each is also a public path of the middleware. */
const PUBLIC_ROUTES = [
  "/",
  "/pricing",
  "/subscribe/:id",
  "/community",
  "/community/search",
  "/community/c/:slug",
  "/community/threads/:id",
  "/support",
  "/support/:number",
  "/email/unsubscribe/:token",
  "/signin",
  "/signup",
  "/signin/continue",
  "/signin/verify",
  "/password/forgot",
  "/password/reset/:token",
];

/*
 * The routers of the packages. Each has JSON routes or a webhook that
 * another system calls with no session: the support tracker's API checks
 * the app's token, and the three webhooks check a signature.
 */
const PACKAGE_ROUTERS = [
  "/api/*",
  "/email/hooks/*",
  "/b/bank/plaid/*",
  "/billing/stripe/*",
];

/* The pages any signed-in person opens, with no role. */
const SIGNED_IN_ROUTES = [
  "/account",
  "/account/twofactor",
  "/checkout/test/:id",
  "/checkout/thanks",
  "/community/new",
  "/support/new",
  "/support/mine",
];

/* The pages an investor opens, and nobody else. */
const INVESTOR_ROUTES = [
  "/investors",
  "/investors/reports/:id",
];

/* A route's address with "1" for each parameter: "/b/support/1". */
function sampleOf(path: string): string {
  return path.replace(/:[a-zA-Z]+/g, "1");
}

/* A request for a route, as its handler receives it. */
function requestFor(path: string): Request {
  const params: Record<string, string> = {};

  for (const name of path.match(/:[a-zA-Z]+/g) ?? []) {
    params[name.slice(1)] = "1";
  }

  const address = sampleOf(path);

  return {
    method: "GET",
    url: address,
    originalUrl: address,
    parsedUrl: new URL(address, "http://localhost"),
    headers: {},
    query: {},
    path: params,
    params,
  } as unknown as Request;
}

/* What a route answered when called directly: the status of the error it
   threw, or "answered" when it returned a page or sent the visitor on. */
async function answerOf(path: string): Promise<string> {
  const route = ROUTES.find((each) => each.path === path);

  if (!route || route.handler instanceof Router || typeof route.handler !== "function") {
    return "no page";
  }

  const response = {
    status(): unknown {
      return response;
    },
    setHeader(): void {},
    redirect(): void {},
  } as unknown as Response;

  try {
    await route.handler(requestFor(path), response);
  } catch (error) {
    return String((error as { statusCode?: number }).statusCode ?? error);
  }

  return "answered";
}

function signInWith(roles: string[]): void {
  const user = auth.createUser({ email: `${roles.join("-") || "none"}@routes.example.com`, name: "Test", roles });

  auth.signIn(user.id);
}

const OPEN = [...PUBLIC_ROUTES, ...PACKAGE_ROUTERS];

/* The routes that are not open to anyone: each has to refuse. */
const GUARDED = ROUTES.map((route) => route.path).filter((path) => !OPEN.includes(path));

test("the routes of the app", () => {
  test("every route is listed once, and every listed route exists", () => {
    const paths = ROUTES.map((route) => route.path);

    equal(new Set(paths).size, paths.length);

    for (const listed of [...OPEN, ...SIGNED_IN_ROUTES, ...INVESTOR_ROUTES]) {
      assert(paths.includes(listed), `${listed} is listed and is not a route`);
    }
  });

  test("a page is public in the middleware exactly when it is in the list of public pages", () => {
    for (const route of ROUTES) {
      if (!(route.handler instanceof Router)) {
        equal(isPublic(sampleOf(route.path)), PUBLIC_ROUTES.includes(route.path), route.path);
      }
    }
  });

  test("a package's router is a router, and every other route is a page", () => {
    for (const route of ROUTES) {
      equal(route.handler instanceof Router, PACKAGE_ROUTERS.includes(route.path), route.path);
    }
  });

  test("with nobody signed in, every route that is not public refuses with 401", async () => {
    assert(GUARDED.length > 0);

    for (const path of GUARDED) {
      equal(await answerOf(path), "401", path);
    }
  });

  test("a customer is refused with 403 by every route but the public pages and the pages of an account", async () => {
    signInWith([]);

    for (const path of GUARDED) {
      if (!SIGNED_IN_ROUTES.includes(path)) {
        equal(await answerOf(path), "403", path);
      }
    }
  });

  test("an investor is refused with 403 by every page of the business application", async () => {
    signInWith(["investor"]);

    for (const path of GUARDED) {
      if (!SIGNED_IN_ROUTES.includes(path) && !INVESTOR_ROUTES.includes(path)) {
        equal(await answerOf(path), "403", path);
      }
    }
  });

  test("an address no route answers is 404 with nobody signed in: the middleware passes it on and the router has no page for it", async () => {
    // The app's router, with every route of the table. index.ts answers a
    // request no route handled with the 404 page.
    const router = new Router({ mount: false });

    for (const route of ROUTES) {
      router.route(route);
    }

    const unknown = [
      "/nothing",
      "/nothing/here",
      "/pricing/more",
      "/account/nothing",
      "/accountx",
      "/investors/nothing",
      "/investors/reports",
      "/checkout",
      "/checkout/test",
      "/signout",
      "/wp-login.php",
      "/.env",
    ];

    for (const address of unknown) {
      const request = requestFor(address);
      let passedOn = false;
      let redirected = "";

      const response = {
        writableEnded: false,
        redirect(to: string): void {
          redirected = to;
        },
      } as unknown as Response;

      gate(request, response, () => {
        passedOn = true;
      });

      equal([passedOn, redirected], [true, ""], address);
      equal(isRouted(address), false, address);
      equal(await router.handle(request, response), false, address);
    }
  });

  test("an address a guarded route answers still sends nobody signed in to sign in", () => {
    for (const path of GUARDED) {
      const request = requestFor(path);
      let passedOn = false;
      let redirected = "";

      const response = {
        redirect(to: string): void {
          redirected = to;
        },
      } as unknown as Response;

      gate(request, response, () => {
        passedOn = true;
      });

      equal(isRouted(sampleOf(path)), true, path);
      equal([passedOn, redirected], [false, "/signin"], path);
    }
  });

  test("an employee with no other role is refused with 403 by the investor pages", async () => {
    signInWith(["employee"]);

    for (const path of INVESTOR_ROUTES) {
      equal(await answerOf(path), "403", path);
    }
  });
});
