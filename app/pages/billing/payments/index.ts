import { Request, Response } from "@elements/app";
import load from "@elements/billing/pages/payments";
import { listBooks } from "#app/shared/books/effects";
import { shellFor } from "#app/shared/shell";
import html from "./template";

export default function route(req: Request, res: Response) {
  const data = load(req, res);

  // Each payment links to what its journal entry did to the books, and the
  // payment the address names has its panel under the list.
  const { books, here, query, ...records } = listBooks("billing.payment", data.payments.map((payment) => payment.id), req);

  return new html({
    shell: shellFor(req),
    data: { ...data, ...records },
    books,
    here,
    query,
  });
}
