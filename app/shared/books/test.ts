import { test, equal } from "@elements/app";
import * as ledger from "@elements/accounting-ledger";
import type { Posting } from "@elements/accounting-ledger/models";
import * as billing from "@elements/billing";
import { PayoutStatus } from "@elements/billing/models";
import { isPayrollDebit } from "./chart";
import { payRunPosting } from "./postings";

function debits(posting: Posting | null): number {
  if (!posting) {
    return 0;
  }

  return posting.lines.reduce((sum, line) => sum + line.debitCents, 0);
}

function credits(posting: Posting | null): number {
  if (!posting) {
    return 0;
  }

  return posting.lines.reduce((sum, line) => sum + line.creditCents, 0);
}

function line(posting: Posting | null, code: string): number {
  if (!posting) {
    return 0;
  }

  const found = posting.lines.find((each) => each.code === code);

  return found ? found.debitCents - found.creditCents : 0;
}

/*
 * What the books hold for one day in one account: debits less credits, in
 * cents. Each test of a billing record uses a day of its own, years before
 * the demo's history, so the day holds that test's entries alone.
 */
function onDay(day: string, code: string): number {
  const account = ledger.findAccount(code);

  return ledger
    .journalEntries({ from: day, to: day })
    .filter((each) => each.accountId === account.id)
    .reduce((sum, each) => sum + each.debitCents - each.creditCents, 0);
}

/* Noon of a day, as the time billing records. */
function noon(day: string): Date {
  return new Date(`${day}T12:00:00Z`);
}

test("postings", () => {
  test("a payment billing records splits into the Stripe balance, the fee, revenue and tax", async () => {
    const day = "2019-03-04";

    await billing.recordPayment({
      vendor: "stripe",
      vendorId: "pi_books_1",
      occurredAt: noon(day),
      description: "SaaS Team, monthly",
      grossCents: 5400,
      feeCents: 187,
      taxCents: 400,
    });

    equal(onDay(day, "1050"), 5213);
    equal(onDay(day, "5100"), 187);
    equal(onDay(day, "4000"), -5000);
    equal(onDay(day, "2200"), -400);
  });

  test("a refund billing records takes the amount from revenue and returns the fee", async () => {
    const paid = await billing.recordPayment({
      vendor: "stripe",
      vendorId: "pi_books_2",
      occurredAt: noon("2019-03-05"),
      grossCents: 5000,
      feeCents: 175,
    });

    const day = "2019-03-06";

    await billing.recordRefund({
      vendor: "stripe",
      vendorId: "re_books_2",
      paymentId: paid.record.id,
      occurredAt: noon(day),
      amountCents: 5000,
      feeRefundedCents: 100,
    });

    equal(onDay(day, "4000"), 5000);
    equal(onDay(day, "1050"), -4900);
    equal(onDay(day, "5100"), -100);
  });

  test("a payout billing records moves the Stripe balance into transit, and one that fails is reversed", async () => {
    const day = "2019-03-07";

    const payout = await billing.recordPayout({
      vendor: "stripe",
      vendorId: "po_books_3",
      occurredAt: noon(day),
      amountCents: 120000,
    });

    equal(onDay(day, "1090"), 120000);
    equal(onDay(day, "1050"), -120000);

    // The ledger finds the payout's entry by the source and the id the
    // payout was posted with, and the books hold the payout once.
    const posted = ledger.findPosting("billing.payout", payout.record.id);
    const before = ledger.effectsOfSource("billing.payout", payout.record.id);

    equal(before.length, 1);
    equal([before[0].id, before[0].source, before[0].sourceId], [posted?.id, "billing.payout", payout.record.id]);

    await billing.changePayoutStatus(payout.record.id, PayoutStatus.Failed);

    // The payout's entry and its reversal, which together change nothing.
    const entries = ledger.effectsOfSource("billing.payout", payout.record.id);

    equal(entries.length, 2);
    equal(ledger.netEffect(entries).assetsCents, 0);
    equal(ledger.findPosting("billing.payout", payout.record.id), undefined);
    equal(entries.filter((entry) => entry.reverses === null && entry.reversedBy === null).length, 0);

    // The same status again, and the other status of a payout that did
    // not arrive, reverse nothing a second time.
    await billing.changePayoutStatus(payout.record.id, PayoutStatus.Failed);
    await billing.changePayoutStatus(payout.record.id, PayoutStatus.Canceled);

    equal(ledger.effectsOfSource("billing.payout", payout.record.id).length, 2);
  });

  test("a payout whose status changes and that reached the bank keeps its one entry in the books", async () => {
    const day = "2019-03-08";

    const payout = await billing.recordPayout({
      vendor: "stripe",
      vendorId: "po_books_4",
      occurredAt: noon(day),
      amountCents: 80000,
      status: PayoutStatus.InTransit,
    });

    await billing.changePayoutStatus(payout.record.id, PayoutStatus.Paid);

    const entries = ledger.effectsOfSource("billing.payout", payout.record.id);

    equal(entries.length, 1);
    equal(entries[0].id, ledger.findPosting("billing.payout", payout.record.id)?.id);
    equal(onDay(day, "1090"), 80000);
  });

  test("a pay run credits clearing for what the provider takes from the bank", () => {
    const posting = payRunPosting({
      id: "run_1",
      vendor: "adp",
      paidOn: "2026-12-15",
      grossCents: 1000000,
      employerTaxesCents: 76500,
      benefitsEmployerCents: 50000,
      totalCents: 1076500,
    });

    equal(debits(posting), credits(posting));
    equal(line(posting, "2150"), -1076500);
    equal(line(posting, "2100"), -50000);
  });

  test("a payroll provider's debit is told apart from other bank descriptions", () => {
    equal(isPayrollDebit("ADP WAGE PAY 123456"), true);
    equal(isPayrollDebit("GUSTO TAX 9981"), true);
    equal(isPayrollDebit("ADAPTIVE INSIGHTS"), false);
  });

  test("a pay run that reverses an earlier one posts the same lines with the sides swapped", () => {
    const posting = payRunPosting({
      id: "run_2",
      vendor: "gusto",
      paidOn: "2021-06-30",
      grossCents: -500000,
      employerTaxesCents: -38250,
      benefitsEmployerCents: 0,
      totalCents: -538250,
    });

    equal(debits(posting), credits(posting));
    equal(line(posting, "6000"), -500000);
    equal(line(posting, "2150"), 538250);
  });

  test("a correction pay run with every amount zero posts nothing", () => {
    const posting = payRunPosting({
      id: "run_3",
      vendor: "gusto",
      paidOn: "2020-03-31",
      grossCents: 0,
      employerTaxesCents: 0,
      benefitsEmployerCents: 0,
      totalCents: 0,
    });

    equal(posting, null);
  });
});
