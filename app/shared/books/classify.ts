import config from "#config";
import type { Account, Classification, ImportedTransaction } from "@elements/accounting-ledger";
import { ACCOUNT_KINDS } from "@elements/accounting-ledger/models";
import type { AccountKind } from "@elements/accounting-ledger/models";

/* The JSON the model must return. newAccount is filled only when no account
   in the chart fits, and the person approves it before it is created. */
const SCHEMA = {
  type: "object",
  properties: {
    code: { type: "string" },
    confidence: { type: "number" },
    reason: { type: "string" },
    newAccount: {
      anyOf: [
        { type: "null" },
        {
          type: "object",
          properties: {
            code: { type: "string" },
            name: { type: "string" },
            kind: { type: "string", enum: ACCOUNT_KINDS },
          },
          required: ["code", "name", "kind"],
          additionalProperties: false,
        },
      ],
    },
  },
  required: ["code", "confidence", "reason", "newAccount"],
  additionalProperties: false,
};

const INSTRUCTIONS = [
  "You are the bookkeeper for a small software company. You are given one transaction from a bank",
  "account, a card or Stripe, and the company's chart of accounts. Choose the one account the other",
  "side of the journal entry posts to. The transaction's own bank or card account is already known,",
  "so never choose it.",
  "",
  "A negative amount is money leaving the account, usually a cost. A positive amount is money",
  "arriving, usually income, a refund of a cost, or a transfer.",
  "",
  "Return the account's code, your confidence from 0 to 1, and one short sentence giving the reason.",
  "Use a confidence under 0.6 when the description does not say what was bought or who paid.",
  "Set newAccount to null unless no account in the chart fits. When none fits, propose one with an",
  "unused four digit code in the right range for its kind, and put the same code in code.",
].join("\n");

interface MessagesResponse {
  content?: { type: string; text?: string }[];
  stop_reason?: string;
  error?: { message?: string };
}

interface Answer {
  code: string;
  confidence: number;
  reason: string;
  newAccount: { code: string; name: string; kind: AccountKind } | null;
}

function dollars(cents: number): string {
  return (cents / 100).toFixed(2);
}

/** What the Messages API answered, as much of a fetch response as classify reads. */
export interface VendorResponse {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
}

/** The key classify sends and the function it sends with. A test passes a stand-in for both. */
export interface Vendor {
  apiKey: string;
  send: (url: string, request: { method: string; headers: Record<string, string>; body: string }) => Promise<VendorResponse>;
}

/* Sends the request. A call that never reaches Claude throws a sentence a person can read. */
async function answerOf(
  vendor: Vendor,
  request: { method: string; headers: Record<string, string>; body: string },
): Promise<VendorResponse> {
  try {
    return await vendor.send("https://api.anthropic.com/v1/messages", request);
  } catch {
    throw new Error("Claude could not be reached, so no account was suggested.");
  }
}

/* The model's answer in a response, or a sentence a person can read when it has none. */
async function readAnswer(response: VendorResponse): Promise<Answer> {
  try {
    const body = (await response.json()) as MessagesResponse;

    if (body.stop_reason === "end_turn") {
      return JSON.parse(body.content?.find((block) => block.type === "text")?.text ?? "") as Answer;
    }
  } catch {
    // The answer was not the JSON that was asked for.
  }

  throw new Error("Claude gave no answer that could be read, so no account was suggested.");
}

/**
 * Suggests the account for an imported transaction by asking Claude. This is
 * the function the app passes to the ledger as its classify hook. It calls
 * the Messages API with fetch, so the app has no SDK dependency. A failed
 * call throws, and the ledger keeps the transaction for review with the
 * error's message as its reason, so every message here is a sentence for the
 * person who reviews it, and never what the vendor sent back.
 * setup/packages.ts passes it only when ANTHROPIC_API_KEY is set, so with no
 * key it is never called.
 *
 * @server
 */
export async function classify(
  transaction: ImportedTransaction,
  accounts: Account[],
  vendor: Vendor = { apiKey: config.anthropic.apiKey, send: fetch },
): Promise<Classification> {
  if (!vendor.apiKey) {
    throw new Error("ANTHROPIC_API_KEY is not set, so no account was suggested.");
  }

  const chart = accounts
    .filter((account) => account.id !== transaction.cashAccountId && account.code !== transaction.cashAccountCode)
    .map((account) => `${account.code} ${account.name} (${account.kind})`)
    .join("\n");

  const question = [
    `Date: ${transaction.postedOn}`,
    `Description: ${transaction.description}`,
    `Amount: ${dollars(transaction.amountCents)}`,
    `Source: ${transaction.source}`,
  ].join("\n");

  const response = await answerOf(vendor, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": vendor.apiKey,
      "anthropic-version": "2026-10-21",
    },
    body: JSON.stringify({
      model: config.anthropic.model,
      max_tokens: 1024,
      output_config: {
        effort: "low",
        format: { type: "json_schema", schema: SCHEMA },
      },
      // The instructions and the chart are the same for every transaction of
      // an import, so they are cached and each call pays for the question.
      system: [
        {
          type: "text",
          text: `${INSTRUCTIONS}\n\nChart of accounts:\n${chart}`,
          cache_control: { type: "ephemeral" },
        },
      ],
      messages: [{ role: "user", content: question }],
    }),
  });

  if (response.status === 401 || response.status === 403) {
    throw new Error("Claude did not accept the key in ANTHROPIC_API_KEY, so no account was suggested.");
  }

  if (!response.ok) {
    throw new Error(`Claude answered with an error (status ${response.status}), so no account was suggested.`);
  }

  const answer = await readAnswer(response);
  const account = accounts.find((each) => each.code === answer.code);

  if (answer.newAccount) {
    return {
      accountId: account?.id ?? "",
      confidence: answer.confidence,
      reason: answer.reason,
      newAccount: answer.newAccount,
    };
  }

  if (!account) {
    throw new Error(`Claude chose the code ${answer.code}, which is not in the chart of accounts.`);
  }

  return {
    accountId: account.id,
    confidence: answer.confidence,
    reason: answer.reason,
  };
}
