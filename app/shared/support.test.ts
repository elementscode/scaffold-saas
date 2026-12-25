import { Request, Response, test, assert, equal } from "@elements/app";
import config from "#config";
import * as auth from "@elements/auth";
import * as communityIssues from "@elements/community-issues";
import type { IssuesOptions } from "@elements/community-issues";
import { IssueSource, IssueVisibility } from "@elements/community-issues/models";
import { router as issuesRouter } from "@elements/community-issues/router";
import { issuesHooks } from "../../setup/packages";
import { authorizeCommunityIssues } from "./guard";

/*
 * The support tracker's JSON API, called through the package's router as
 * index.ts mounts it, with the app's own hooks. Another system proves
 * itself with the app's token. It is not staff: it keeps the tracking key
 * each new issue is answered with, and reads or comments on a private issue
 * with that key.
 */

/* The token of these tests. The app's own comes from SUPPORT_API_TOKEN. */
const TOKEN = "made-up-support-token-of-the-tests";

/* What a route answered: its status and its JSON, or the status of the error it threw. */
interface Answer {
  status: number;
  body: Record<string, unknown>;
}

/*
 * Calls a route of the API as the router receives it under /api: a method,
 * the address after /api, a JSON body and an Authorization header.
 */
async function call(method: string, address: string, body: unknown, authorization: string | null): Promise<Answer> {
  const parsedUrl = new URL(address, "http://localhost");
  const answer: Answer = { status: 200, body: {} };

  const request = {
    method,
    url: address,
    originalUrl: `/api${address}`,
    parsedUrl,
    headers: authorization === null ? {} : { authorization },
    params: {},
    path: {},
    query: Object.fromEntries(parsedUrl.searchParams),
    body: () => body,
    bodyAsync: async () => body,
  } as unknown as Request;

  const response = {
    writableEnded: false,
    headersSent: false,
    status(code: number): unknown {
      answer.status = code;

      return response;
    },
    send(value: Record<string, unknown>): void {
      answer.body = value;
    },
  } as unknown as Response;

  try {
    const matched = await issuesRouter.handle(request, response);

    return matched ? answer : { status: 404, body: {} };
  } catch (error) {
    return { status: (error as { statusCode?: number }).statusCode ?? 500, body: {} };
  }
}

/*
 * Runs a test with the app's token set to TOKEN. Every other hook and
 * option is the app's own, and the app's own hook is put back after.
 */
async function withToken(run: () => Promise<void>): Promise<void> {
  const options = config.communityIssues as IssuesOptions;

  communityIssues.configure(options, {
    ...issuesHooks,
    authorize: (action, about) => authorizeCommunityIssues(action, about, TOKEN),
  });

  try {
    await run();
  } finally {
    communityIssues.configure(options, issuesHooks);
  }
}

const BEARER = `Bearer ${TOKEN}`;

/* A private issue the API submits for a person with no account. */
const LEE = {
  title: "Order 1042 arrived damaged",
  body: "The box was crushed.",
  name: "Lee Wong",
  email: "lee@customer.test",
  visibility: IssueVisibility.Private,
  source: IssueSource.Agent,
};

test("the support tracker's JSON API", () => {
  test("with no token or a wrong token, every route refuses and nothing is stored", async () => {
    const before = communityIssues.countIssues({}, { userId: null, staff: true });

    await withToken(async () => {
      for (const authorization of [null, "", "Bearer ", "Bearer wrong", TOKEN, `Bearer ${TOKEN}x`]) {
        equal((await call("POST", "/issues", LEE, authorization)).status, 403, String(authorization));
        equal((await call("GET", "/issues/1", undefined, authorization)).status, 403, String(authorization));
        equal((await call("POST", "/issues/1/comments", { body: "Hello" }, authorization)).status, 401, String(authorization));

        equal(
          (await call("POST", "/issues/1/comments", { body: "Hello", key: "a-key" }, authorization)).status,
          403,
          String(authorization),
        );
      }
    });

    equal(communityIssues.countIssues({}, { userId: null, staff: true }), before);
  });

  test("without the token a stored private issue and a number no issue has get the one answer", async () => {
    await withToken(async () => {
      const stored = Number((await call("POST", "/issues", LEE, BEARER)).body.number);
      const missing = stored + 100000;
      const before = communityIssues.listComments(stored, { userId: null, staff: true }).length;

      for (const authorization of [null, "Bearer wrong"]) {
        for (const number of [stored, missing]) {
          equal((await call("GET", `/issues/${number}`, undefined, authorization)).status, 403, `${authorization} ${number}`);

          equal(
            (await call("POST", `/issues/${number}/comments`, { body: "Hello", key: "a-key" }, authorization)).status,
            403,
            `${authorization} ${number}`,
          );
        }
      }

      equal(communityIssues.listComments(stored, { userId: null, staff: true }).length, before);

      // With the token and no key the two numbers are one answer as well.
      equal((await call("GET", `/issues/${stored}`, undefined, BEARER)).status, 404);
      equal((await call("GET", `/issues/${missing}`, undefined, BEARER)).status, 404);
    });
  });

  test("with the token and no key a private issue is not readable and takes no comment, and with its key it is and does", async () => {
    await withToken(async () => {
      const created = await call("POST", "/issues", LEE, BEARER);
      const number = Number(created.body.number);
      const key = String(created.body.key);

      equal(created.status, 201);
      assert(key !== "", "the answer to a new issue has its tracking key");
      equal(created.body.trackingUrl, `${String(created.body.trackingUrl).split("?")[0]}?key=${key}`);

      // The token alone is what any visitor is: the private issue is not found.
      equal((await call("GET", `/issues/${number}`, undefined, BEARER)).status, 404);
      equal((await call("GET", `/issues/${number}?key=`, undefined, BEARER)).status, 404);
      equal((await call("GET", `/issues/${number}?key=${key}x`, undefined, BEARER)).status, 404);
      equal((await call("POST", `/issues/${number}/comments`, { body: "Any news?" }, BEARER)).status, 401);
      equal((await call("POST", `/issues/${number}/comments`, { body: "Any news?", key: `${key}x` }, BEARER)).status, 401);

      const read = await call("GET", `/issues/${number}?key=${key}`, undefined, BEARER);

      equal([read.status, read.body.number, read.body.commentCount], [200, number, 0]);

      const commented = await call("POST", `/issues/${number}/comments`, { body: "Any news?", key }, BEARER);

      equal([commented.status, commented.body.number], [201, number]);
      equal((await call("GET", `/issues/${number}?key=${key}`, undefined, BEARER)).body.commentCount, 1);

      // The comment is the submitter's, with the name and address the issue holds.
      const stored = communityIssues.listComments(number, { userId: null, staff: true });

      equal(stored.map((comment) => [comment.authorUserId, comment.authorEmail]), [[null, "lee@customer.test"]]);

      // The key of one issue opens no other.
      const other = await call("POST", "/issues", { ...LEE, title: "Refund for order 1042", email: "kim@customer.test" }, BEARER);
      const otherNumber = Number(other.body.number);

      equal((await call("GET", `/issues/${otherNumber}?key=${key}`, undefined, BEARER)).status, 404);
      equal((await call("POST", `/issues/${otherNumber}/comments`, { body: "Mine?", key }, BEARER)).status, 401);

      // Without the token the key reads and writes nothing through the API.
      equal((await call("GET", `/issues/${number}?key=${key}`, undefined, null)).status, 403);
      equal((await call("POST", `/issues/${number}/comments`, { body: "Hello", key }, null)).status, 403);
    });
  });

  test("with the token and no key a public issue is read as any visitor reads it", async () => {
    await withToken(async () => {
      const created = await call("POST", "/issues", { ...LEE, visibility: IssueVisibility.Public }, BEARER);
      const read = await call("GET", `/issues/${Number(created.body.number)}`, undefined, BEARER);

      equal([read.status, read.body.title], [200, LEE.title]);
    });
  });

  test("the token makes nobody staff: a signed-in customer with the token reads no private issue of another person", async () => {
    await withToken(async () => {
      const created = await call("POST", "/issues", LEE, BEARER);
      const number = Number(created.body.number);
      const customer = auth.createUser({ email: "customer@support.example.com", name: "Customer", roles: [] });

      auth.signIn(customer.id);

      equal((await call("GET", `/issues/${number}`, undefined, BEARER)).status, 404);
      equal((await call("POST", `/issues/${number}/comments`, { body: "Hello" }, BEARER)).status, 403);
    });
  });
});
