import { Request, Response } from "@elements/app";
import load from "@elements/billing/pages/customer";
import { booksOf } from "#app/shared/books/effects";
import { shellFor } from "#app/shared/shell";
import html from "./template";

export default function route(req: Request, res: Response) {
  const data = load(req, res);

  return new html({
    shell: shellFor(req),
    data,

    // What the payments and refunds the page lists did to the books. Each
    // is posted under the kind of the row, with the row's id.
    books: booksOf(data.activity.map((each) => ({ source: `billing.${each.kind}`, sourceId: each.id }))),
  });
}
