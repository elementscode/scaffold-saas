import { Request, Response } from "@elements/app";
import load from "@elements/billing/pages/payouts";
import { listBooks } from "#app/shared/books/effects";
import { shellFor } from "#app/shared/shell";
import html from "./template";

export default function route(req: Request, res: Response) {
  const data = load(req, res);

  // Each payout links to what its journal entry did to the books, and the
  // payout the address names has its panel under the list.
  const { books, here, query, ...records } = listBooks("billing.payout", data.payouts.map((payout) => payout.id), req);

  return new html({
    shell: shellFor(req),
    data: { ...data, ...records },
    books,
    here,
    query,
  });
}
