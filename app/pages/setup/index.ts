import { Request, Response } from "@elements/app";
import config from "#config";
import * as bankFeeds from "@elements/bank-feeds";
import * as billing from "@elements/billing";
import * as ledger from "@elements/accounting-ledger";
import * as payroll from "@elements/payroll";
import { SOFTWARE_COMPANY_CHART } from "#app/shared/books/chart";
import { requireFinance } from "#app/shared/guard";
import { shellFor } from "#app/shared/shell";
import { balanceRows } from "./balances";
import html from "./template";

/* The number of steps the page has. */
const STEP_COUNT = 6;

/* The step ?step=3 names, counted from 0, or -1 when the address names none. */
function stepOf(req: Request): number {
  const step = Number(req.query.step ?? "");

  return Number.isInteger(step) && step >= 1 && step <= STEP_COUNT ? step - 1 : -1;
}

export default function route(req: Request, res: Response) {
  requireFinance();

  const saved = ledger.listAccounts();
  const hasChart = saved.length > 0;

  return new html({
    shell: shellFor(req),
    startStep: stepOf(req),
    hasChart,
    balances: balanceRows(),
    progress: {
      bankAccounts: bankFeeds.listAccounts().length,
      payments: billing.listPayments().length,
      payRuns: payroll.listPayRuns().length,
      hasStripeKey: config.billingStripe.secretKey !== "",
      hasPlaidKeys: config.bankFeedsPlaid.clientId !== "" && config.bankFeedsPlaid.secret !== "",
      hasClaudeKey: config.anthropic.apiKey !== "",
      claudeModel: config.anthropic.model,
    },
    rulePatterns: ledger.listRules().map((rule) => rule.pattern.toLowerCase()),
    accounts: hasChart
      ? saved.map((account) => ({ code: account.code, name: account.name, kind: account.kind }))
      : SOFTWARE_COMPANY_CHART.map((account) => ({ ...account })),
  });
}
