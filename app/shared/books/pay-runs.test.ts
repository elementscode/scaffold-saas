import { ForbiddenError, NotFoundError, ValidationError, db, test, equal, throws } from "@elements/app";
import * as ledger from "@elements/accounting-ledger";
import type { TransactionEffect } from "@elements/accounting-ledger";
import * as auth from "@elements/auth";
import * as payroll from "@elements/payroll";
import { WithdrawalKind } from "@elements/payroll/models";
import { postPayRun, refusalOf, repostPayRun } from "./pay-runs";
import { PAY_RUN_SOURCE, payRunPosting } from "./postings";
import type { PayRunAmounts } from "./postings";

/* A day years before the demo's history, so the balances below hold these pay runs alone. */
const PAID_ON = "2019-05-15";

/* Wages and Payroll Clearing in the chart of app/shared/books/chart.ts. */
const WAGES = "6000";
const CLEARING = "2150";

function payRun(grossCents: number): PayRunAmounts {
  const employerTaxesCents = Math.round(grossCents * 0.0765);

  return {
    id: crypto.randomUUID(),
    vendor: "adp",
    paidOn: PAID_ON,
    grossCents,
    employerTaxesCents,
    benefitsEmployerCents: 0,
    totalCents: grossCents + employerTaxesCents,
  };
}

/* The pay day of the pay runs these tests import through payroll. */
const IMPORTED_ON = "2019-06-14";

/* A pay run as a provider's file gives it, which payroll stores once by its vendor and pay day. */
function imported(grossCents: number): payroll.PayRunInput {
  const employerTaxesCents = Math.round(grossCents * 0.0765);
  const netPayCents = Math.round(grossCents * 0.75);
  const totalCents = grossCents + employerTaxesCents;

  return {
    vendor: "adp",
    paidOn: IMPORTED_ON,
    grossCents,
    employeeTaxesCents: grossCents - netPayCents,
    employerTaxesCents,
    benefitsEmployerCents: 0,
    deductionsCents: 0,
    netPayCents,
    totalCents,
    details: {
      employees: 4,
      earnings: { "Total Paid": grossCents },
      employeeTaxes: { "Tax Withheld": grossCents - netPayCents },
      employerTaxes: { "Employer Liability": employerTaxesCents },
      deductions: {},
      employerBenefits: {},
      withdrawals: [
        { kind: WithdrawalKind.NetPay, amountCents: netPayCents },
        { kind: WithdrawalKind.Taxes, amountCents: totalCents - netPayCents },
      ],
      notes: [],
    },
  };
}

/*
 * The live entries of a pay run: the posted entries the ledger lists for
 * the pay run that reverse nothing and that nothing reversed. The books
 * hold a pay run once when there is one.
 */
function live(payRunId: string): TransactionEffect[] {
  return ledger
    .effectsOfSource(PAY_RUN_SOURCE, payRunId)
    .filter((effect) => effect.reverses === null && effect.reversedBy === null);
}

function signInAsFinance(): void {
  const user = auth.createUser({ email: "finance@pay-runs.example.com", name: "Finance", roles: ["employee", "finance"] });

  auth.signIn(user.id);
}

test("a pay run in the books", () => {
  test("a pay run posts wages and what the provider takes", () => {
    const run = payRun(1000000);

    postPayRun(run);

    equal(ledger.ledgerBalance(WAGES, PAID_ON), 1000000);
    equal(ledger.ledgerBalance(CLEARING, PAID_ON), 1076500);
  });

  test("a corrected pay run is reversed and posted again, so the books hold the new amounts", () => {
    const run = payRun(1000000);

    postPayRun(run);
    repostPayRun({ ...run, grossCents: 1100000, employerTaxesCents: 84150, totalCents: 1184150 });

    equal(ledger.ledgerBalance(WAGES, PAID_ON), 1100000);
    equal(ledger.ledgerBalance(CLEARING, PAID_ON), 1184150);
  });

  test("a second correction reverses the entry of the first correction, not the first entry again", () => {
    const run = payRun(1000000);

    postPayRun(run);
    repostPayRun({ ...run, grossCents: 1100000, employerTaxesCents: 84150, totalCents: 1184150 });
    repostPayRun({ ...run, grossCents: 900000, employerTaxesCents: 68850, totalCents: 968850 });

    equal(ledger.ledgerBalance(WAGES, PAID_ON), 900000);
    equal(ledger.ledgerBalance(CLEARING, PAID_ON), 968850);
  });

  test("a pay run corrected to zero is only reversed, and can be given amounts again", () => {
    const run = payRun(500000);

    postPayRun(run);
    repostPayRun({ ...run, grossCents: 0, employerTaxesCents: 0, totalCents: 0 });

    equal(ledger.ledgerBalance(WAGES, PAID_ON), 0);

    repostPayRun(run);

    equal(ledger.ledgerBalance(WAGES, PAID_ON), 500000);
  });

  test("the ledger finds a pay run's entry by the source and the id the pay run was posted with", () => {
    const run = payRun(1000000);

    equal(ledger.findPosting(PAY_RUN_SOURCE, run.id), undefined);

    postPayRun(run);

    const posted = ledger.findPosting(PAY_RUN_SOURCE, run.id);

    const entries = live(run.id);

    equal(entries.length, 1);
    equal(posted?.id, entries[0].id);
    equal([entries[0].source, entries[0].sourceId], [payRunPosting(run)?.source, payRunPosting(run)?.sourceId]);
    equal([entries[0].source, entries[0].sourceId], ["payroll.payRun", run.id]);
  });

  test("a pay run imported again with other amounts, twice, has one live entry in the books, with the newest amounts", async () => {
    signInAsFinance();

    const first = await payroll.recordPayRun(imported(1000000));
    const id = first.payRun.id;

    equal([first.isNew, live(id).length], [true, 1]);
    equal(ledger.findPosting(PAY_RUN_SOURCE, id)?.id, live(id)[0].id);

    const second = await payroll.recordPayRun(imported(1100000));

    equal([second.payRun.id, second.isChanged], [id, true]);
    equal(live(id).length, 1);
    equal(ledger.findPosting(PAY_RUN_SOURCE, id)?.id, live(id)[0].id);

    // The same file again changes nothing.
    const same = await payroll.recordPayRun(imported(1100000));

    equal([same.isNew, same.isChanged, live(id).length], [false, false, 1]);

    const third = await payroll.recordPayRun(imported(900000));

    equal([third.isChanged, live(id).length], [true, 1]);

    // The first entry, the two it was replaced by, and the two reversals.
    equal(ledger.effectsOfSource(PAY_RUN_SOURCE, id).length, 5);
    equal(live(id)[0].change.expensesCents, 900000 + Math.round(900000 * 0.0765));
    equal(ledger.ledgerBalance(WAGES, IMPORTED_ON), 900000);
  });

  test("an account missing from the chart refuses a pay run with a ValidationError in the ledger's words", async () => {
    signInAsFinance();

    db.query`
      update accountingLedger.accounts
      set code = '6009'
      where code = ${WAGES}
    `;

    const posting = throws(() => postPayRun(payRun(1000000))) as Error;

    equal([posting instanceof ValidationError, posting.message], [true, `No account has the code ${WAGES}.`]);

    const reposting = throws(() => repostPayRun(payRun(1000000))) as Error;

    equal([reposting instanceof ValidationError, reposting.message], [true, `No account has the code ${WAGES}.`]);

    // Through payroll, as an import reaches the hook.
    let refusal: unknown = null;

    try {
      await payroll.recordPayRun(imported(1000000));
    } catch (error) {
      refusal = error;
    }

    equal([refusal instanceof ValidationError, (refusal as Error).message], [true, `No account has the code ${WAGES}.`]);
  });

  test("only the ledger's missing account becomes a ValidationError, and every other error is the same error, thrown on", () => {
    const missing = refusalOf(new NotFoundError("No account has the code 6000."));

    equal([missing instanceof ValidationError, (missing as Error).message], [true, "No account has the code 6000."]);

    // Payroll ends an import with a 500 for an error that is not a
    // ValidationError, and shows none of its words.
    for (const error of [new Error("connection lost"), new TypeError("x is undefined"), new ForbiddenError(), "a text"]) {
      equal(refusalOf(error) === error, true);
    }

    const refused = new ValidationError("The books are closed through 2019-12-31. Pick a later date.");

    equal(refusalOf(refused) === refused, true);
  });
});
