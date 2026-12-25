import type { Posting } from "@elements/accounting-ledger/models";
import { CODES } from "./chart";

/* The journal entry of a pay run. A payment, a refund and a payout are
   posted by the ledger's own functions, called from setup/packages.ts. */

/**
 * The source of a pay run's journal entry. The entry's sourceId is the pay
 * run's id, and the ledger finds the entry that holds a pay run by the two.
 */
export const PAY_RUN_SOURCE = "payroll.payRun";

/** A pay run as payroll reports it, in whole cents. */
export interface PayRunAmounts {
  id: string;
  vendor: string;
  paidOn: string;
  grossCents: number;
  employerTaxesCents: number;
  benefitsEmployerCents: number;

  /** What the provider takes from the bank for this pay run. */
  totalCents: number;
}

/* A line from one signed amount: a positive amount is a debit and a
   negative amount is a credit of the same size. */
function debit(code: string, cents: number) {
  return { code, debitCents: Math.max(cents, 0), creditCents: Math.max(-cents, 0) };
}

/* The same for an account that goes up with a credit. */
function credit(code: string, cents: number) {
  return debit(code, -cents);
}

/**
 * A pay run. Wages, the employer's taxes and the employer's share of
 * benefits are costs. What the provider takes from the bank is owed to
 * Payroll Clearing until the bank debit arrives. A cost the provider does
 * not take from the bank stays in Payroll Liabilities.
 *
 * A provider's export also has correction pay runs. One that reverses an
 * earlier run has negative amounts, and its lines are the earlier run's
 * with the sides swapped. One with every amount zero posts nothing, and the
 * result is null.
 */
export function payRunPosting(run: PayRunAmounts): Posting | null {
  const costCents = run.grossCents + run.employerTaxesCents + run.benefitsEmployerCents;
  const notPaidCents = costCents - run.totalCents;

  if (costCents === 0 && run.totalCents === 0) {
    return null;
  }

  return {
    postedOn: run.paidOn,
    memo: `Payroll, ${run.vendor}`,
    source: PAY_RUN_SOURCE,
    sourceId: run.id,
    lines: [
      debit(CODES.wages, run.grossCents),
      debit(CODES.payrollTaxes, run.employerTaxesCents),
      debit(CODES.benefits, run.benefitsEmployerCents),
      credit(CODES.payrollClearing, run.totalCents),
      credit(CODES.payrollLiabilities, notPaidCents),
    ],
  };
}
