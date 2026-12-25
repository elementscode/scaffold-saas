import * as ledger from "@elements/accounting-ledger";
import { AccountKind, localToday } from "@elements/accounting-ledger/models";
import type { JournalLine } from "@elements/accounting-ledger/models";
import * as metricsCash from "@elements/metrics-cash";
import type { CashHistory, CashMonth, CashMovement, IncomeMonth } from "@elements/metrics-cash/models";

/*
 * The two functions the cash metrics ask the app for. The cash metrics
 * package has no table: it works out burn, runway and run rate from the
 * months these return, and both read the ledger.
 */

/**
 * What changed cash among journal lines, one amount for each transaction
 * that changed cash.
 *
 * cashAccountIds are the accounts whose entries are cash. A debit to one
 * adds to cash and a credit takes from it. A transaction counts
 * once, by its net effect on those accounts together. A transaction that
 * moves money from one of the accounts to another nets to zero and is
 * left out.
 *
 * equityAccountIds are the equity accounts. A transaction with a line on
 * one of them is an opening: the balance an account held when the books
 * began, which posts against Opening Balance Equity, or money the owners
 * put in, which posts against a stock account. Such cash was neither
 * earned nor spent, so the cash metrics add it to cash and count it in no
 * month's cash in. Every other transaction is a movement.
 */
export function journalCash(lines: JournalLine[], cashAccountIds: Set<string>, equityAccountIds: Set<string>): CashHistory {
  const netOf = new Map<string, CashMovement>();
  const withEquity = new Set<string>();

  for (const line of lines) {
    if (equityAccountIds.has(line.accountId)) {
      withEquity.add(line.transactionId);
    }

    if (cashAccountIds.has(line.accountId)) {
      const found = netOf.get(line.transactionId) ?? { day: ledger.toDay(line.postedOn), cents: 0 };

      found.cents += line.debitCents - line.creditCents;
      netOf.set(line.transactionId, found);
    }
  }

  const history: CashHistory = { openings: [], movements: [] };

  for (const [transactionId, change] of netOf) {
    if (change.cents === 0) {
      continue;
    }

    if (withEquity.has(transactionId)) {
      history.openings.push(change);
    } else {
      history.movements.push(change);
    }
  }

  return history;
}

/**
 * The ledger accounts whose entries are the company's cash. The ledger
 * decides which they are, so the cash metrics, the balance sheet and the
 * cash flow statement count the same money: the bank accounts, the Stripe
 * balance and what is on its way from Stripe, and Transfers Between
 * Accounts. A transfer between two bank accounts is imported once from each
 * side, and each side posts against Transfers Between Accounts, so a
 * transfer is neither cash in nor cash out. What a card owes is a
 * liability and is not taken off cash, and a bank transaction that waits
 * on the review page is not in the books yet, so it is not in cash.
 *
 * @server
 */
export function cashAccountIds(): Set<string> {
  return new Set(ledger.cashAccounts().map((account) => account.id));
}

/* The ids of the ledger's equity accounts. */
function equityAccountIds(): Set<string> {
  const equity = ledger.listAccounts().filter((account) => account.kind === AccountKind.Equity);

  return new Set(equity.map((account) => account.id));
}

/**
 * The company's cash month by month up to a day, today unless one is
 * given: the cashByMonth hook of the cash metrics. It counts the posted
 * entries of the ledger's cash accounts. An opening balance is in a
 * month's ending cash and in no month's cash in.
 *
 * @server
 */
export function cashByMonth(asOf: string = localToday()): CashMonth[] {
  const history = journalCash(ledger.journalEntries({ to: asOf }), cashAccountIds(), equityAccountIds());

  return metricsCash.cashByMonthOf(history, asOf.slice(0, 7));
}

/**
 * Revenue and expenses of each month that has an entry, from the ledger's
 * income and cost accounts: the incomeByMonth hook of the cash metrics.
 *
 * @server
 */
export function incomeByMonth(): IncomeMonth[] {
  return ledger.incomeByMonth(ledger.listAccounts(), ledger.journalEntries()).map((each) => {
    return { month: each.month, revenueCents: each.revenueCents, expensesCents: each.costCents };
  });
}
