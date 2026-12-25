import { NotFoundError, ValidationError } from "@elements/app";
import * as ledger from "@elements/accounting-ledger";
import { PAY_RUN_SOURCE, payRunPosting } from "./postings";
import type { PayRunAmounts } from "./postings";

/*
 * A pay run in the books. A pay run is one journal entry, posted with the
 * source PAY_RUN_SOURCE and the pay run's id. A posted entry is never
 * edited, so when a corrected file gives a stored pay run other amounts,
 * the ledger's repost reverses the entry the pay run has and posts the pay
 * run as it is now. The ledger finds the entry that holds a pay run by the
 * same source and id, so the app keeps no table of its own for it.
 *
 * Both functions run inside an import. Payroll shows the person who dropped
 * a file the text of a ValidationError as the reason the file is refused,
 * and ends the import with a 500 for any other error. The ledger says an
 * account of the posting is missing from the chart with a NotFoundError,
 * which a person fixes on the Accounts page, so refusalOf gives payroll
 * that one as a ValidationError with the ledger's own words. Every other
 * error is thrown on as it is.
 */

/** The error an import is given for an error of the ledger. */
export function refusalOf(error: unknown): unknown {
  return error instanceof NotFoundError ? new ValidationError(error.message) : error;
}

/**
 * Posts the journal entry of a new pay run. A pay run with every amount
 * zero has nothing to post. It runs inside payroll's transaction, so a pay
 * run is never stored without its entry.
 *
 * @server
 */
export function postPayRun(run: PayRunAmounts): void {
  const posting = payRunPosting(run);

  if (!posting) {
    return;
  }

  try {
    ledger.post(posting);
  } catch (error) {
    throw refusalOf(error);
  }
}

/**
 * Replaces the journal entry of a pay run whose amounts changed. The
 * ledger's repost reverses the entry the pay run has and posts the pay run
 * as it is now, under the same source and id. A pay run corrected to zero
 * has nothing to post, so the entry it has is only reversed. It runs inside
 * payroll's transaction, so a change that cannot be posted is not stored.
 *
 * @server
 */
export function repostPayRun(run: PayRunAmounts): void {
  const posting = payRunPosting(run);

  if (!posting) {
    const held = ledger.findPosting(PAY_RUN_SOURCE, run.id);

    if (held) {
      ledger.reverse(held.id);
    }

    return;
  }

  try {
    ledger.repost(posting);
  } catch (error) {
    throw refusalOf(error);
  }
}
