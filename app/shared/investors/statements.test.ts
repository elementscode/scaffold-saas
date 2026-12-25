import { test, equal } from "@elements/app";
import { statementProblems } from "@elements/investor-reports";
import * as ledger from "@elements/accounting-ledger";
import { CODES } from "#app/shared/books/chart";
import { comparisonQuarter, reportStatements } from "./statements";

test("a quarter is compared with the same quarter a year earlier when the books cover it", () => {
  equal(comparisonQuarter({ year: 2026, quarter: 3 }, "2025-07-01"), { year: 2025, quarter: 3 });
  equal(comparisonQuarter({ year: 2026, quarter: 3 }, "2024-01-15"), { year: 2025, quarter: 3 });
});

test("a quarter is compared with the quarter before when the books do not go back a year", () => {
  equal(comparisonQuarter({ year: 2026, quarter: 3 }, "2025-12-01"), { year: 2026, quarter: 2 });
  equal(comparisonQuarter({ year: 2026, quarter: 2 }, "2025-12-01"), { year: 2026, quarter: 1 });
});

test("a quarter is compared with nothing when the books cover neither quarter in full", () => {
  // The books began in December, part of the way through the quarter before.
  equal(comparisonQuarter({ year: 2026, quarter: 1 }, "2025-12-01"), null);
  equal(comparisonQuarter({ year: 2026, quarter: 1 }, null), null);
});

test("the statements the ledger gives for a quarter tie", () => {
  // Books that begin in December 2025 with stock sold for cash, a sale in
  // the second quarter of 2026 and a sale and a cost in the third. The test
  // also passes with the demo company's entries in the same books.
  ledger.post({
    postedOn: "2025-12-01",
    memo: "Stock sold",
    lines: [
      { code: "1010", debitCents: 90000000, creditCents: 0 },
      { code: "3100", debitCents: 0, creditCents: 90000000 },
    ],
  });

  ledger.post({
    postedOn: "2026-05-11",
    memo: "A sale",
    lines: [
      { code: "1010", debitCents: 400000, creditCents: 0 },
      { code: CODES.subscriptions, debitCents: 0, creditCents: 400000 },
    ],
  });

  ledger.post({
    postedOn: "2026-08-03",
    memo: "A sale",
    lines: [
      { code: "1010", debitCents: 700000, creditCents: 0 },
      { code: CODES.subscriptions, debitCents: 0, creditCents: 700000 },
    ],
  });

  ledger.post({
    postedOn: "2026-08-20",
    memo: "Wages",
    lines: [
      { code: CODES.wages, debitCents: 250000, creditCents: 0 },
      { code: "1010", debitCents: 0, creditCents: 250000 },
    ],
  });

  const statements = reportStatements({ year: 2026, quarter: 3 });

  equal(statementProblems(statements), []);
  equal(statements.income.comparison?.label, "Q2 2026");
  equal(statements.cashFlow.sections.map((section) => section.label), [
    "Operating activities",
    "Investing activities",
    "Financing activities",
  ]);

  // The two lines of equity the ledger names alike have two names here.
  const labels = statements.balanceSheet.equity.map((line) => line.label);

  equal(new Set(labels).size, labels.length);
});
