import { Request, Response } from "@elements/app";
import load from "@elements/payroll/pages/payroll";
import { booksOfPayRun, listBooks } from "#app/shared/books/effects";
import { shellFor } from "#app/shared/shell";
import html from "./template";

export default function route(req: Request, res: Response) {
  const data = load(req, res);
  const ids = (data.year?.payRuns ?? []).map((payRun) => payRun.id);

  // Each pay run links to what its journal entry did to the books. The pay
  // run the address names has its panel under the page: the entry it was
  // posted as, and when a corrected file changed it, the reversal and the
  // entry that holds it now.
  const { books, here, query, records } = listBooks("payroll.payRun", ids, req);

  return new html({
    shell: shellFor(req),
    // The page's title and heading are the name the sidebar gives the page.
    data: { ...data, title: "Pay Runs" },
    posted: Object.keys(records ?? {}),
    books: books === null ? null : booksOfPayRun(String(req.query.books)),
    here,
    query,
  });
}
