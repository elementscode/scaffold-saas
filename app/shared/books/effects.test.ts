import { Request, test, equal } from "@elements/app";
import * as auth from "@elements/auth";
import * as ledger from "@elements/accounting-ledger";
import { booksLink, booksOf, booksOfPayRun, equationOn, listBooks } from "./effects";
import { postPayRun, repostPayRun } from "./pay-runs";

/* A day years before the demo's history. */
const DAY = "2019-06-03";

function signInWith(roles: string[]): void {
  const user = auth.createUser({ email: `${crypto.randomUUID()}@example.com`, name: "Test", roles });

  auth.signIn(user.id);
}

/* Posts a payment of $299.00 with a fee of $8.97, and returns its id. */
function postPayment(): string {
  const id = crypto.randomUUID();

  ledger.postPayment({
    source: "billing.payment",
    sourceId: id,
    postedOn: DAY,
    memo: "SaaS Team, monthly",
    grossCents: 29900,
    feeCents: 897,
  });

  return id;
}

function asking(url: string, query: Record<string, string> = {}): Request {
  return { url, query, params: {} } as unknown as Request;
}

test("the books of a record", () => {
  test("finance reads what a payment and its refund did to the equation", () => {
    signInWith(["employee", "finance"]);

    const payment = postPayment();
    const refund = crypto.randomUUID();

    ledger.postRefund({
      source: "billing.refund",
      sourceId: refund,
      postedOn: DAY,
      memo: "Refund",
      amountCents: 29900,
    });

    const books = booksOf([
      { source: "billing.payment", sourceId: payment },
      { source: "billing.refund", sourceId: refund },
    ]);

    equal(books?.length, 2);
    equal(books?.map((effect) => effect.change.assetsCents), [29003, -29900]);
    equal(ledger.netEffect(books ?? []).expensesCents, 897);
  });

  test("a person without the finance role, and nobody signed in, get no books", () => {
    const payment = postPayment();

    equal(booksOf([{ source: "billing.payment", sourceId: payment }]), null);

    signInWith(["employee"]);

    equal(booksOf([{ source: "billing.payment", sourceId: payment }]), null);
    equal(booksOfPayRun(crypto.randomUUID()), null);
    equal(listBooks("billing.payment", [payment], asking("/b/billing/payments")), {
      books: null,
      here: "",
      query: "",
    });
  });

  test("a list has a link for each row with an entry, and the effect of the row its address names", () => {
    signInWith(["employee", "finance"]);

    const payment = postPayment();
    const other = crypto.randomUUID();
    const plain = listBooks("billing.payment", [payment, other], asking("/b/billing/payments?page=2", { page: "2" }));
    const reference = ledger.effectsOfSource("billing.payment", payment)[0].reference;

    equal(plain.books, null);
    equal(plain.recordsLabel, "Books");
    equal(plain.records, { [payment]: { id: payment, text: reference } });

    // A row's link stays on the page the browser is on and keeps its page number.
    equal(plain.query, "page=2");
    equal(booksLink(plain.query, payment), `?page=2&books=${payment}#books`);
    equal(booksLink("", payment), `?books=${payment}#books`);

    const chosen = listBooks(
      "billing.payment",
      [payment, other],
      asking(`/b/billing/payments?books=${payment}`, { books: payment }),
    );

    equal(chosen.here, `/b/billing/payments?books=${payment}`);
    equal(chosen.books?.map((effect) => effect.reference), [reference]);

    // A row the page does not list names nothing.
    equal(listBooks("billing.payment", [other], asking(`/b/billing/payments?books=${payment}`, { books: payment })).books, null);
  });

  test("a corrected pay run shows its first entry, the reversal and the entry that holds it now", () => {
    signInWith(["employee", "finance"]);

    const run = {
      id: crypto.randomUUID(),
      vendor: "adp",
      paidOn: DAY,
      grossCents: 1000000,
      employerTaxesCents: 76500,
      benefitsEmployerCents: 0,
      totalCents: 1076500,
    };

    postPayRun(run);

    equal(booksOfPayRun(run.id)?.map((effect) => effect.change.liabilitiesCents), [1076500]);

    repostPayRun({ ...run, grossCents: 1100000, employerTaxesCents: 84150, totalCents: 1184150 });

    const books = booksOfPayRun(run.id) ?? [];

    equal(books.map((effect) => effect.change.liabilitiesCents).sort((a, b) => a - b), [-1076500, 1076500, 1184150]);
    equal(ledger.netEffect(books).expensesCents, 1184150);
  });

  test("the equation of a day is in balance", () => {
    const today = equationOn("2026-12-23");

    equal(today.day, "2026-12-23");
    equal(ledger.equationDifferenceCents(today.amounts), 0);
  });
});
