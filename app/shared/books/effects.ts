import { Request } from "@elements/app";
import { effectsOfSources, equationTotals } from "@elements/accounting-ledger";
import type { EquationAmounts, SourceRecord, TransactionEffect } from "@elements/accounting-ledger";
import { AccountingLedgerAction } from "@elements/accounting-ledger/models";
import { mayLedger } from "#app/shared/guard";
import { isLocalPath } from "#app/shared/local-path";
import { PAY_RUN_SOURCE } from "./postings";

/* What a record of billing or payroll did to the books. Each function takes
   the source and sourceId the app posted the record with, which
   app/shared/books/postings.ts sets. */

/**
 * What the records did to the accounting equation: every posted
 * transaction of theirs, oldest first, and a transaction that reverses one.
 * Null when the signed-in person may not read the ledger, so the page draws
 * no panel for them.
 *
 * @server
 */
export function booksOf(records: SourceRecord[]): TransactionEffect[] | null {
  if (!mayLedger(AccountingLedgerAction.Read)) {
    return null;
  }

  return effectsOfSources(records);
}

/**
 * What one pay run did to the books: the entry it was first posted as,
 * with its reversal when a corrected file changed the pay run, and the
 * entry that holds the pay run now. The ledger finds every one by the pay
 * run's source and id. Null when the signed-in person may not read the
 * ledger.
 *
 * @server
 */
export function booksOfPayRun(payRunId: string): TransactionEffect[] | null {
  return booksOf([{ source: PAY_RUN_SOURCE, sourceId: payRunId }]);
}

/** A row of a list that has a journal entry: the row's id, and the entry's reference for the link to read. */
export interface BooksRecord {
  id: string;
  text: string;
}

/**
 * What a list page of billing or payroll shows of the books. records has
 * an entry for each row that has a journal entry, by the row's id. The
 * page's template makes each one a link with booksLink. books is the effect
 * of the row the address names in its `books` query, or null when it names
 * none. here is the address of the page with that row named. query is the
 * rest of the page's own query, which booksLink keeps.
 */
export interface ListBooks {
  recordsLabel?: string;
  records?: Record<string, BooksRecord>;
  books: TransactionEffect[] | null;
  here: string;
  query: string;
}

/* The page's own query with every value but `books`, such as "page=2", or "". */
function queryWithoutBooks(req: Request): string {
  const url = new URL(req.url ?? "/", "http://localhost");

  url.searchParams.delete("books");

  return url.searchParams.toString();
}

/**
 * The link from a row of a list to the Books panel of that row: the page
 * the browser is on, with the row named in the `books` query and the
 * page's other values kept, such as "?page=2&books=<id>#books". query is
 * what listBooks returned.
 */
export function booksLink(query: string, rowId: string): string {
  return `${queryWithBooks(query, rowId)}#books`;
}

/* A page's query with one row named: "?page=2&books=<id>". */
function queryWithBooks(query: string, rowId: string): string {
  return `?${query === "" ? "" : `${query}&`}books=${rowId}`;
}

/**
 * The address of the page a request is for, with a query: the path the
 * router matched, which the Books panel links back to. It is "" for a path
 * that is not a path of this app, and the panel then has no link back.
 *
 * @server
 */
export function hereWith(req: Request, query: string): string {
  const path = (req.parsedUrl ?? new URL(req.url ?? "/", "http://localhost")).pathname;

  return isLocalPath(path) ? `${path}${query}` : "";
}

/**
 * The books of one page of a list: a record for each row that has a journal
 * entry, and the effect of the row the request names in its `books` query.
 * source is the name the app posts the rows under, and ids are the ids of
 * the rows the page lists. One call reads every row's entry. A person who
 * may not read the ledger gets no records and no panel.
 *
 * @server
 */
export function listBooks(source: string, ids: string[], req: Request): ListBooks {
  const chosen = String(req.query?.books ?? "");
  const query = queryWithoutBooks(req);
  const here = ids.includes(chosen) ? hereWith(req, queryWithBooks(query, chosen)) : "";

  if (!mayLedger(AccountingLedgerAction.Read)) {
    return { books: null, here, query };
  }

  const effects = effectsOfSources(ids.map((id) => ({ source, sourceId: id })));
  const records: Record<string, BooksRecord> = {};

  for (const effect of effects) {
    if (effect.source === source && effect.sourceId !== null) {
      records[effect.sourceId] = { id: effect.sourceId, text: effect.reference };
    }
  }

  if (here === "") {
    return { recordsLabel: "Books", records, books: null, here, query };
  }

  const posted = effects.find((effect) => effect.source === source && effect.sourceId === chosen);
  const books = effects.filter((effect) => effect === posted || (posted && effect.reverses === posted.reference));

  return { recordsLabel: "Books", records, books, here, query };
}

/** The accounting equation at the end of a day, for the Today page. */
export interface EquationToday {
  day: string;
  amounts: EquationAmounts;
}

/**
 * The balance of each part of the accounting equation at the end of a day.
 *
 * @server
 */
export function equationOn(day: string): EquationToday {
  return { day, amounts: equationTotals(day) };
}
