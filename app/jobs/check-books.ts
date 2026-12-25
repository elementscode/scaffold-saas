import { Job } from "@elements/app";
import * as ledger from "@elements/accounting-ledger";

/**
 * Runs every rule of the ledger against the stored books, once a day. It
 * writes nothing to the books. A check that fails is written to the app's
 * log with the first rows that break it, and the Books Check page shows
 * the same report to finance.
 */
export class CheckBooksJob extends Job {
  run() {
    const report = ledger.verify();

    for (const check of report.checks) {
      if (!check.ok) {
        console.error(`books check failed: ${check.id}, ${check.failures} rows: ${check.ids.join(", ")}`);
      }
    }
  }
}
