import { Job } from "@elements/app";
import * as ledger from "@elements/accounting-ledger";

/**
 * Asks Claude for the account of imported transactions that no rule matched,
 * 25 at a time, and stores each answer as a suggestion on the review page.
 * When more are waiting it schedules itself again, so an import of a year of
 * bank history is suggested in the background while the page stays usable.
 */
export class ClassifyImportsJob extends Job {
  run() {
    const classified = ledger.classifyPending(25);

    if (classified === 25) {
      new ClassifyImportsJob().schedule();
    }
  }
}
