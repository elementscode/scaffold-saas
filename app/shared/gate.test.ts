import { Request, Response, test, equal } from "@elements/app";
import * as auth from "@elements/auth";
import { gate, pathOf } from "./gate";

/*
 * A request as the app's middleware receives it. The runtime reads a
 * request's address into `parsedUrl` this way before any middleware runs:
 * slashes at the start are read as one, and the URL parser resolves "." and
 * "..", and reads "\" as "/".
 */
function request(address: string): Request {
  const url = address.startsWith("//") ? address.replace(/^\/+/, "/") : address;

  return { url: address, originalUrl: address, parsedUrl: new URL(url, "http://localhost"), headers: {} } as unknown as Request;
}

/* What the middleware did with a request: let it through, sent the visitor
   somewhere, or refused it with a status. */
function answer(address: string): string {
  let result = "nothing";

  const response = {
    redirect(to: string, status: number = 302): void {
      result = `${status} ${to}`;
    },
  } as unknown as Response;

  try {
    gate(request(address), response, () => {
      result = "next";
    });
  } catch (error) {
    result = String((error as { statusCode?: number }).statusCode);
  }

  return result;
}

function signInWith(roles: string[]): void {
  const user = auth.createUser({ email: `${roles.join("-") || "none"}@gate.example.com`, name: "Test", roles });

  auth.signIn(user.id);
}

/* Every way of writing an address under /b that we know of. */
const BUSINESS_FORMS = [
  "/b",
  "/b/",
  "/b//",
  "//b",
  "///b",
  "/./b",
  "/x/../b",
  "/pricing/../b",
  "/subscribe/../b",
  "/community/../b/support",
  "/api/../b/users",
  "/%2e/b",
  "/x/%2e%2e/b",
  "/x/%2E%2E/b",
  "/B",
  "/B/Support",
  "/%2Fb",
  "/%2fb/support",
  "/b%2Fsupport",
  "/b%2fusers",
  "/%62",
  "/%62/support",
  "\\b",
  "/b\\support",
  "/b//support",
  "//b/support",
  "//b//support//",
  "/b/support",
  "/b/support/",
  "/b/support?next=/pricing",
  "/b?/pricing",
  "/b#/pricing",
  "/b/bank/plaid",
  "/b/bank/plaid/webhook/../return",
  "/b/bank/plaid/webhookx",
  "/b/./support",
  "/b/x/../users",
];

test("the app's middleware", () => {
  test("it reads the path the router matches", () => {
    equal(pathOf(request("//b/support")), "/b/support");
    equal(pathOf(request("/x/../b")), "/b");
    equal(pathOf(request("/b/")), "/b");
    equal(pathOf(request("/")), "/");
    equal(pathOf(request("//")), "/");
  });

  test("an address that starts with /\\ names a host, and the router and the middleware both read the path after it", () => {
    // The URL parser reads "/\b" as "//b": the host b and the path "/". The
    // router matches the home page for it, and never a page under /b.
    equal(pathOf(request("/\\b")), "/");
    equal(pathOf(request("/\\b/support")), "/support");
    equal(pathOf(request("/\\b/b/users")), "/b/users");
    equal(answer("/\\b/b/users"), "302 /signin");
    equal(answer("/\\b/account"), "302 /signin");
  });

  test("nobody signed in is sent to sign in from every way of writing an address under /b", () => {
    for (const address of BUSINESS_FORMS) {
      equal(answer(address), "302 /signin", address);
    }
  });

  test("a customer is refused with 403 at every way of writing an address under /b", () => {
    signInWith([]);

    for (const address of BUSINESS_FORMS) {
      equal(answer(address), "403", address);
    }
  });

  test("an investor is refused with 403 at every way of writing an address under /b", () => {
    signInWith(["investor"]);

    for (const address of BUSINESS_FORMS) {
      equal(answer(address), "403", address);
    }
  });

  test("an employee is let through to the business application", () => {
    signInWith(["employee"]);

    equal(answer("/b"), "next");
    equal(answer("/b/support"), "next");
    equal(answer("//b/support"), "next");
  });

  test("the public pages are let through with nobody signed in, and the pages that need a sign in are not", () => {
    equal(answer("/"), "next");
    equal(answer("//"), "next");
    equal(answer("/pricing"), "next");
    equal(answer("/pricing/"), "next");
    equal(answer("/community/threads/abc"), "next");
    equal(answer("/b/bank/plaid/webhook"), "next");
    equal(answer("/account"), "302 /signin");
    equal(answer("//account"), "302 /signin");
    equal(answer("/community/new"), "302 /signin");
    equal(answer("/community/new/"), "302 /signin");
    equal(answer("//support/mine"), "302 /signin");
    equal(answer("/investors"), "302 /signin");
    equal(answer("/checkout/thanks"), "302 /signin");
  });

  test("an address outside /b that no route answers is passed on to the router's 404, signed in or not", () => {
    const unknown = ["/nothing", "/nothing/here", "/accountx", "/account/nothing", "/investors/nothing", "/checkout", "//nothing", "/x/../nothing"];

    for (const address of unknown) {
      equal(answer(address), "next", address);
    }

    signInWith([]);

    for (const address of unknown) {
      equal(answer(address), "next", address);
    }
  });

  test("an address a guarded route answers only when read loosely is still guarded", () => {
    equal(answer("/Account"), "302 /signin");
    equal(answer("/ACCOUNT/TwoFactor"), "302 /signin");
    equal(answer("/%61ccount"), "302 /signin");
    equal(answer("/investors//reports/1"), "302 /signin");
    equal(answer("/b/nothing"), "302 /signin");
    equal(answer("/b/nothing/at/all"), "302 /signin");
  });

  test("a path longer than any page's is never public and needs the employee role", () => {
    const long = `/community/${"a".repeat(3000)}`;
    const slashes = `/community/${"/".repeat(3000)}x`;

    equal(answer(long), "302 /signin");
    equal(answer(slashes), "302 /signin");

    signInWith([]);

    equal(answer(long), "403");
    equal(answer(slashes), "403");
  });

  test("a customer opens the account page and the pages that post", () => {
    signInWith([]);

    equal(answer("/account"), "next");
    equal(answer("/community/new"), "next");
    equal(answer("/investors"), "next");
  });
});
