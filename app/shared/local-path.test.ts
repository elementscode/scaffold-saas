import { Request, test, equal } from "@elements/app";
import { hereWith } from "./books/effects";
import { isLocalPath } from "./local-path";

/* A request whose path is given as the router would hold it. */
function requestAt(pathname: string): Request {
  return { url: pathname, parsedUrl: { pathname } } as unknown as Request;
}

test("an address the app links or redirects to", () => {
  test("a path of the app is accepted", () => {
    equal(isLocalPath("/"), true);
    equal(isLocalPath("/b"), true);
    equal(isLocalPath("/b/billing/payments"), true);
    equal(isLocalPath("/b/books/transactions/JE-1042"), true);
    equal(isLocalPath("/9"), true);
  });

  test("an address a browser reads as another site is refused", () => {
    equal(isLocalPath("/%09/evil.example"), false);
    equal(isLocalPath("//evil.example"), false);
    equal(isLocalPath("/\\evil.example"), false);
    equal(isLocalPath("https://evil.example"), false);
    equal(isLocalPath("/%2Fevil.example"), false);
    equal(isLocalPath("/%5Cevil.example"), false);
    equal(isLocalPath("/\t/evil.example"), false);
    equal(isLocalPath("/b\n/evil.example"), false);
    equal(isLocalPath("/b\\evil.example"), false);
    equal(isLocalPath("/.//evil.example"), false);
    equal(isLocalPath("javascript:alert(1)"), false);
    equal(isLocalPath("evil.example"), false);
    equal(isLocalPath(" /b"), false);
    equal(isLocalPath(""), false);
    equal(isLocalPath("/%"), false);
    equal(isLocalPath(`/${"a".repeat(3000)}`), false);
  });

  test("the link back to a list page is the page's own path, and nothing for any other address", () => {
    equal(hereWith(requestAt("/b/billing/payments"), "?books=1"), "/b/billing/payments?books=1");
    equal(hereWith(requestAt("/%09/evil.example"), "?books=1"), "");
    equal(hereWith(requestAt("//evil.example"), "?books=1"), "");
    equal(hereWith(requestAt("/\\evil.example"), "?books=1"), "");
    equal(hereWith(requestAt("https://evil.example"), "?books=1"), "");
  });
});
