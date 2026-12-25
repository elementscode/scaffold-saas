import { test, equal } from "@elements/app";
import type { Account, ImportedTransaction } from "@elements/accounting-ledger";
import { classify } from "./classify";
import type { Vendor, VendorResponse } from "./classify";

/*
 * The classify hook against a stand-in for Claude in place of the network.
 * The ledger stores the message of an error the hook throws as the reason a
 * person reads on the Pending Transactions page, so each failure is checked
 * to be a sentence of the app's own and never what the vendor sent back.
 */

const ACCOUNTS = [
  { id: "a-1010", code: "1010", name: "Checking", kind: "asset" },
  { id: "a-6100", code: "6100", name: "Software", kind: "expense" },
] as unknown as Account[];

const TRANSACTION: ImportedTransaction = {
  source: "bank",
  sourceId: "t-1",
  postedOn: "2026-12-14",
  description: "GITHUB INC",
  amountCents: -2100,
  cashAccountId: "a-1010",
  cashAccountCode: "1010",
};

/* A vendor that answers every request with one status and one body. */
function vendorAnswering(status: number, body: unknown, apiKey: string = "made-up-key"): Vendor {
  return {
    apiKey,
    send: async (): Promise<VendorResponse> => ({ ok: status < 300, status, json: async () => body }),
  };
}

/* The message of the error classify throws for a vendor, or "" when it throws none. */
async function reasonFor(vendor: Vendor): Promise<string> {
  try {
    await classify(TRANSACTION, ACCOUNTS, vendor);
  } catch (error) {
    return (error as Error).message;
  }

  return "";
}

test("the classify hook", () => {
  test("returns the account Claude chose, with its confidence and reason", async () => {
    const text = JSON.stringify({ code: "6100", confidence: 0.9, reason: "A software subscription.", newAccount: null });
    const vendor = vendorAnswering(200, { stop_reason: "end_turn", content: [{ type: "text", text }] });

    equal(await classify(TRANSACTION, ACCOUNTS, vendor), {
      accountId: "a-6100",
      confidence: 0.9,
      reason: "A software subscription.",
    });
  });

  test("says the key was not accepted when Claude rejects it, without the vendor's own words", async () => {
    const rejected = { type: "error", error: { type: "authentication_error", message: "invalid x-api-key" } };
    const reason = await reasonFor(vendorAnswering(401, rejected));

    equal(reason, "Claude did not accept the key in ANTHROPIC_API_KEY, so no account was suggested.");
    equal(reason.includes("invalid x-api-key"), false);
  });

  test("says Claude answered with an error for any other failed call", async () => {
    const reason = await reasonFor(vendorAnswering(529, { error: { message: "Overloaded" } }));

    equal(reason, "Claude answered with an error (status 529), so no account was suggested.");
  });

  test("says Claude could not be reached when the call itself fails", async () => {
    const vendor: Vendor = {
      apiKey: "made-up-key",
      send: async () => {
        throw new TypeError("fetch failed");
      },
    };

    equal(await reasonFor(vendor), "Claude could not be reached, so no account was suggested.");
  });

  test("says no answer could be read when the answer is not the JSON that was asked for", async () => {
    const cut = vendorAnswering(200, { stop_reason: "max_tokens", content: [{ type: "text", text: "{" }] });
    const notJson = vendorAnswering(200, { stop_reason: "end_turn", content: [{ type: "text", text: "sorry" }] });

    equal(await reasonFor(cut), "Claude gave no answer that could be read, so no account was suggested.");
    equal(await reasonFor(notJson), "Claude gave no answer that could be read, so no account was suggested.");
  });

  test("with no key it calls nothing and says the key is not set", async () => {
    let calls = 0;

    const vendor: Vendor = {
      apiKey: "",
      send: async () => {
        calls += 1;

        return { ok: true, status: 200, json: async () => ({}) };
      },
    };

    equal(await reasonFor(vendor), "ANTHROPIC_API_KEY is not set, so no account was suggested.");
    equal(calls, 0);
  });
});
